import { useState, useMemo, useEffect } from 'react';
import api from '../services/api';
import { formatRupiah, formatDate, formatDateTime } from '../utils';
import html2pdf from 'html2pdf.js';
import Swal from 'sweetalert2';
import { ProfitLossContent } from '../components/ProfitLossContent';
import PrintReportLayout from '../components/PrintReportLayout';
import ViewModeToggle from '../components/ui/ViewModeToggle';
import {
    FiFileText, FiDollarSign, FiShoppingCart, FiUsers, FiPrinter,
    FiDownload, FiCalendar, FiTrendingUp, FiBox, FiAlertTriangle, FiActivity,
    FiChevronLeft, FiChevronRight, FiPieChart, FiArrowUpRight, FiArrowDownRight, FiSend, FiZap
} from 'react-icons/fi';

export default function ReportsPage() {
    const [activeTab, setActiveTab] = useState('sales');
    const [viewMode, setViewMode] = useState('card');
    const [dateFrom, setDateFrom] = useState(() => {
        const d = new Date(); d.setMonth(d.getMonth() - 1);
        return d.toISOString().slice(0, 10);
    });
    const [dateTo, setDateTo] = useState(() => new Date().toISOString().slice(0, 10));

    // Pagination state per tab
    const [pages, setPages] = useState({ sales: 1, products: 1, customers: 1, movements: 1 });
    const PER_PAGE = 10;

    const [allTransactions, setAllTransactions] = useState([]);
    const [allProducts, setAllProducts] = useState([]);
    const [allCustomers, setAllCustomers] = useState([]);
    const [allCashFlow, setAllCashFlow] = useState([]);
    const [allStockMovements, setAllStockMovements] = useState([]);
    const [storeInfo, setStoreInfo] = useState({ name: 'ABADI JAYA', tagline: 'Percetakan & Fotocopy', footer: 'SISTEM MONITORING & INVENTORI TERPADU | DOKUMEN DIGENERATE SECARA OTOMATIS' });

    useEffect(() => {
        const loadData = async () => {
            try {
                const [trxRes, prdRes, cstRes, cfRes, smRes, setRes] = await Promise.all([
                    api.get('/transactions').catch(e => { console.error('Failed to load transactions:', e.message); return { data: [] }; }),
                    api.get('/products').catch(e => { console.error('Failed to load products:', e.message); return { data: [] }; }),
                    api.get('/customers').catch(() => ({ data: [] })),
                    api.get('/finance').catch(e => { console.error('Failed to load finance:', e.message); return { data: [] }; }),
                    api.get('/reports/stock-movements').catch(e => { console.error('Failed to load stock movements:', e.message); return { data: [] }; }),
                    api.get('/settings').catch(() => ({ data: [] }))
                ]);
                setAllTransactions(Array.isArray(trxRes.data) ? trxRes.data : []);
                setAllProducts(Array.isArray(prdRes.data) ? prdRes.data : []);
                setAllCustomers(Array.isArray(cstRes.data) ? cstRes.data : []);
                setAllCashFlow(Array.isArray(cfRes.data) ? cfRes.data : []);
                setAllStockMovements(Array.isArray(smRes.data) ? smRes.data : []);

                const info = {};
                if (Array.isArray(setRes.data)) {
                    setRes.data.forEach(s => { info[s.key] = s.value; });
                }
                setStoreInfo({
                    name: info.store_name || 'ABADI JAYA',
                    tagline: info.store_tagline || 'Percetakan & Fotocopy',
                    footer: info.receipt_footer || 'SISTEM MONITORING & INVENTORI TERPADU | DOKUMEN DIGENERATE SECARA OTOMATIS'
                });
            } catch (err) {
                console.error('Failed to load reports data:', err);
            } finally {
                // Done loading
            }
        };
        loadData();
    }, []);

    // Force Light Mode for Printing
    useEffect(() => {
        const handleBeforePrint = () => {
            document.documentElement.classList.remove('dark');
        };
        const handleAfterPrint = () => {
            // Restore dark mode if it was active
            const savedTheme = localStorage.getItem('pos_theme');
            if (savedTheme === 'dark') {
                document.documentElement.classList.add('dark');
            }
        };
        window.addEventListener('beforeprint', handleBeforePrint);
        window.addEventListener('afterprint', handleAfterPrint);
        return () => {
            window.removeEventListener('beforeprint', handleBeforePrint);
            window.removeEventListener('afterprint', handleAfterPrint);
        };
    }, []);

    // Filter transactions by date range
    const transactions = useMemo(() => {
        return allTransactions.filter(t => {
            const d = t.date ? new Date(t.date).toISOString().slice(0, 10) : '';
            return d >= dateFrom && d <= dateTo;
        }).sort((a, b) => new Date(b.date || b.createdAt) - new Date(a.date || a.createdAt));
    }, [allTransactions, dateFrom, dateTo]);

    const products = useMemo(() => {
        return allProducts.filter(p => !p.is_deleted);
    }, [allProducts]);

    const stats = useMemo(() => {
        return {
            revenue: transactions.reduce((s, t) => s + (t.total || 0), 0),
            sales: transactions.length,
            customers: allCustomers.length,
            products: products.length,
            lowStock: allProducts.filter(p => p.stock <= (p.minStock || 0) && (p.minStock || 0) > 0).length
        };
    }, [transactions, products, allCustomers, allProducts]);

    const totals = useMemo(() => {
        const cashIn = allCashFlow.filter(c => c.type === 'in').reduce((s, c) => s + (c.amount || 0), 0);
        const cashOut = allCashFlow.filter(c => c.type === 'out').reduce((s, c) => s + (c.amount || 0), 0);
        const lowStockProducts = allProducts.filter(p => p.stock <= (p.minStock || 0) && (p.minStock || 0) > 0);
        const totalStockValue = allProducts.reduce((s, p) => s + (p.sellPrice || 0) * (p.stock || 0), 0);

        return { cashIn, cashOut, lowStockProducts, totalStockValue };
    }, [allProducts, allCashFlow]);

    const productSales = useMemo(() => {
        const map = {};
        transactions.forEach(t => {
            (t.items || []).forEach(item => {
                const key = item.productId || item.name;
                if (!map[key]) map[key] = { name: item.name, qty: 0, revenue: 0 };
                map[key].qty += item.qty;
                map[key].revenue += item.subtotal || (item.qty * item.price);
            });
        });
        return Object.values(map).sort((a, b) => b.revenue - a.revenue);
    }, [transactions]);

    // Simple derived constants for UI and Exports
    const totalRevenue = stats.revenue;
    const totalTrx = stats.sales;
    const avgTrx = totalTrx > 0 ? Math.round(totalRevenue / totalTrx) : 0;
    const cashIn = totals.cashIn;
    const lowStockProducts = totals.lowStockProducts;
    const totalStockValue = totals.totalStockValue;

    const stockMovements = useMemo(() => {
        return allStockMovements.filter(sm => {
            const dateStr = sm.date || sm.created_at;
            const d = dateStr ? new Date(dateStr).toISOString().slice(0, 10) : '';
            return d >= dateFrom && d <= dateTo;
        }).sort((a, b) => new Date(b.date || b.created_at) - new Date(a.date || a.created_at));
    }, [allStockMovements, dateFrom, dateTo]);

    // Payment method breakdown
    const paymentBreakdown = useMemo(() => {
        const map = {};
        transactions.forEach(t => {
            const m = (t.paymentType || t.paymentMethod || 'tunai').toLowerCase();
            map[m] = (map[m] || 0) + (t.total || 0);
        });
        return Object.entries(map).map(([method, amount]) => ({ method, amount }));
    }, [transactions]);

    // Paginated Data
    const paginatedSales = useMemo(() => {
        return transactions.slice((pages.sales - 1) * PER_PAGE, pages.sales * PER_PAGE);
    }, [transactions, pages.sales]);

    const paginatedProducts = useMemo(() => {
        return allProducts.slice((pages.products - 1) * PER_PAGE, pages.products * PER_PAGE);
    }, [allProducts, pages.products]);

    const paginatedCustomers = useMemo(() => {
        return allCustomers.slice((pages.customers - 1) * PER_PAGE, pages.customers * PER_PAGE);
    }, [allCustomers, pages.customers]);

    const paginatedMovements = useMemo(() => {
        return stockMovements.slice((pages.movements - 1) * PER_PAGE, pages.movements * PER_PAGE);
    }, [stockMovements, pages.movements]);

    const handlePageChange = (tab, p) => {
        setPages(prev => ({ ...prev, [tab]: p }));
    };

    // window.print() is used directly in buttons

    // Excel / CSV Export Helpers
    const exportToExcel = (data, filename, headers) => {
        // Simple XML Spreadsheet format (works in Excel)
        let xml = '<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?><Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet" xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet" xmlns:html="http://www.w3.org/TR/REC-html40"><Worksheet ss:Name="Sheet1"><Table>';

        // Headers
        xml += '<Row>';
        headers.forEach(h => {
            xml += `<Cell><Data ss:Type="String">${h}</Data></Cell>`;
        });
        xml += '</Row>';

        // Data
        data.forEach(row => {
            xml += '<Row>';
            headers.forEach(h => {
                const val = row[h] ?? '';
                const type = typeof val === 'number' ? 'Number' : 'String';
                xml += `<Cell><Data ss:Type="${type}">${val}</Data></Cell>`;
            });
            xml += '</Row>';
        });

        xml += '</Table></Worksheet></Workbook>';

        const blob = new Blob([xml], { type: 'application/vnd.ms-excel' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `${filename}_${new Date().toISOString().slice(0, 10)}.xls`;
        link.click();
    };

    const _exportCSV = (data, filename, headers) => {
        const csv = [headers.join(','), ...data.map(row => headers.map(h => {
            const val = row[h] ?? '';
            return typeof val === 'string' && val.includes(',') ? `"${val}"` : val;
        }).join(','))].join('\n');
        const blob = new Blob(['\ufeff' + csv], { type: 'text/csv;charset=utf-8;' });
        const link = document.createElement('a');
        link.href = URL.createObjectURL(blob);
        link.download = `${filename}_${new Date().toISOString().slice(0, 10)}.csv`;
        link.click();
    };

    const exportSalesExcel = () => {
        const data = transactions.map(t => ({
            'No Invoice': t.invoiceNo,
            'Tanggal': formatDateTime(t.date),
            'Pelanggan': t.customerName || 'Umum',
            'Tipe': t.type,
            'Total': t.total,
            'Pembayaran': t.paymentType || t.paymentMethod,
            'Kasir': t.userName,
        }));
        exportToExcel(data, 'laporan_penjualan', ['No Invoice', 'Tanggal', 'Pelanggan', 'Tipe', 'Total', 'Pembayaran', 'Kasir']);
    };

    const exportProductExcel = () => {
        const data = allProducts.map(p => ({
            'Kode': p.code,
            'Nama': p.name,
            'Harga Beli': p.buyPrice,
            'Harga Jual': p.sellPrice,
            'Stok': p.stock,
            'Satuan': p.unit,
        }));
        exportToExcel(data, 'laporan_produk', ['Kode', 'Nama', 'Harga Beli', 'Harga Jual', 'Stok', 'Satuan']);
    };

    const exportMovementsExcel = () => {
        const data = stockMovements.map(sm => ({
            'Tanggal': formatDateTime(sm.date),
            'Produk': sm.product_name,
            'Tipe': sm.type.toUpperCase(),
            'Qty': sm.qty,
            'Referensi': sm.reference || '-',
            'Catatan': sm.notes || '-'
        }));
        exportToExcel(data, 'laporan_mutasi_stok', ['Tanggal', 'Produk', 'Tipe', 'Qty', 'Referensi', 'Catatan']);
    };

    const exportCustomerExcel = () => {
        const data = allCustomers.map(c => ({
            'Nama': c.name,
            'Telepon': c.phone,
            'Alamat': c.address,
            'Tipe': c.type,
            'Total Transaksi': c.totalTrx || 0,
            'Total Belanja': c.totalSpend || 0,
        }));
        exportToExcel(data, 'laporan_pelanggan', ['Nama', 'Telepon', 'Alamat', 'Tipe', 'Total Transaksi', 'Total Belanja']);
    };

    const exportProfitLossExcel = () => {
        // Special export for Profit Loss
        const data = [
            { 'Kategori': 'Pendapatan Kotor', 'Nilai': totalRevenue },
            { 'Kategori': 'Diskon Diberikan', 'Nilai': transactions.reduce((s, t) => s + (t.discount || 0), 0) },
            { 'Kategori': 'Laba Bersih (Estimasi)', 'Nilai': totalRevenue } // Simplified for now
        ];
        exportToExcel(data, 'laporan_laba_rugi', ['Kategori', 'Nilai']);
    };

    const handleExportPDF = () => {
        Swal.fire({
            title: 'Mengekspor Laporan...',
            text: 'Tunggu sejenak, sedang memproses PDF',
            allowOutsideClick: false,
            didOpen: async () => {
                Swal.showLoading();
                const reportId = activeTab === 'sales' ? 'print-sales' :
                    activeTab === 'products' ? 'print-products' :
                        activeTab === 'movements' ? 'print-movements' :
                            activeTab === 'customers' ? 'print-customers' :
                                activeTab === 'profit-loss' ? 'print-profit-loss' : 'print-report-content';
                const element = document.getElementById(reportId);
                if (element) {
                    const wasHidden = element.classList.contains('hidden');
                    if (wasHidden) {
                        element.classList.remove('hidden');
                        element.classList.add('block');
                    }
                    const opt = {
                        margin: 10,
                        filename: `Laporan_${activeTab}_${Date.now()}.pdf`,
                        image: { type: 'jpeg', quality: 0.98 },
                        html2canvas: {
                            scale: 2,
                            useCORS: true,
                            backgroundColor: '#ffffff',
                            logging: false
                        },
                        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' }
                    };
                    try {
                        await html2pdf().set(opt).from(element).save();
                        Swal.fire({
                            icon: 'success',
                            title: 'Berhasil!',
                            text: 'Laporan PDF telah diunduh.',
                            confirmButtonColor: '#3b82f6'
                        });
                    } catch {
                        Swal.fire({
                            icon: 'error',
                            title: 'Gagal',
                            text: 'Gagal memproses PDF',
                            confirmButtonColor: '#ef4444'
                        });
                    } finally {
                        if (wasHidden) {
                            element.classList.add('hidden');
                            element.classList.remove('block');
                        }
                    }
                } else {
                    Swal.fire({ icon: 'warning', text: 'Data tidak tersedia' });
                }
            }
        });
    };

    const handleGenerateReport = async () => {
        const currentYear = new Date().getFullYear();
        const currentMonth = new Date().getMonth();
        const months = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
        const tabNames = { 'sales': 'Penjualan', 'products': 'Stok Produk', 'movements': 'Mutasi Stok', 'customers': 'Pelanggan', 'profit-loss': 'Laba Rugi' };

        // Step 1: Pick period type with custom styled cards
        const { value: periodType } = await Swal.fire({
            title: 'Generate Laporan',
            html: `
                <p style="color:#94a3b8;font-size:13px;margin-bottom:20px">Generate laporan <b style="color:#f59e0b">${tabNames[activeTab]}</b> dalam format PDF</p>
                <div id="period-cards" style="display:flex;gap:14px;justify-content:center">
                    <div data-value="monthly" class="period-card" style="flex:1;padding:20px 16px;border-radius:16px;border:2px solid #334155;background:#1e293b;cursor:pointer;text-align:center;transition:all .2s ease">
                        <div style="font-size:32px;margin-bottom:8px">📅</div>
                        <div style="font-size:14px;font-weight:800;color:#f1f5f9;letter-spacing:0.5px">BULANAN</div>
                        <div style="font-size:11px;color:#64748b;margin-top:4px">Per bulan</div>
                    </div>
                    <div data-value="yearly" class="period-card" style="flex:1;padding:20px 16px;border-radius:16px;border:2px solid #334155;background:#1e293b;cursor:pointer;text-align:center;transition:all .2s ease">
                        <div style="font-size:32px;margin-bottom:8px">📆</div>
                        <div style="font-size:14px;font-weight:800;color:#f1f5f9;letter-spacing:0.5px">TAHUNAN</div>
                        <div style="font-size:11px;color:#64748b;margin-top:4px">Per tahun</div>
                    </div>
                </div>
                <input type="hidden" id="swal-period-type" value="">
            `,
            showCancelButton: true,
            cancelButtonText: 'Batal',
            confirmButtonText: 'Lanjut →',
            confirmButtonColor: '#f59e0b',
            didOpen: () => {
                const cards = document.querySelectorAll('.period-card');
                cards.forEach(card => {
                    card.addEventListener('click', () => {
                        cards.forEach(c => { c.style.border = '2px solid #334155'; c.style.background = '#1e293b'; });
                        card.style.border = '2px solid #f59e0b';
                        card.style.background = '#292524';
                        document.getElementById('swal-period-type').value = card.dataset.value;
                    });
                });
            },
            preConfirm: () => {
                const val = document.getElementById('swal-period-type').value;
                if (!val) { Swal.showValidationMessage('Pilih salah satu periode!'); return false; }
                return val;
            }
        });

        if (!periodType) return;

        let from, to, periodLabel;

        if (periodType === 'monthly') {
            const { value: formValues } = await Swal.fire({
                title: '📅 Pilih Bulan',
                html: `
                    <p style="color:#94a3b8;font-size:12px;margin-bottom:16px">Pilih bulan dan tahun untuk laporan</p>
                    <div style="display:flex;gap:12px;justify-content:center">
                        <select id="swal-month" style="flex:1;padding:14px;border-radius:12px;border:2px solid #334155;font-weight:700;font-size:14px;outline:none;background:#1e293b;color:#f1f5f9;cursor:pointer;appearance:auto">
                            ${months.map((m, i) => `<option value="${i}" ${i === currentMonth ? 'selected' : ''}>${m}</option>`).join('')}
                        </select>
                        <select id="swal-year" style="width:120px;padding:14px;border-radius:12px;border:2px solid #334155;font-weight:700;font-size:14px;outline:none;background:#1e293b;color:#f1f5f9;cursor:pointer;appearance:auto">
                            ${Array.from({ length: 5 }, (_, i) => currentYear - i).map(y => `<option value="${y}">${y}</option>`).join('')}
                        </select>
                    </div>
                `,
                focusConfirm: false,
                showCancelButton: true,
                cancelButtonText: 'Batal',
                confirmButtonText: '⚡ Generate PDF',
                confirmButtonColor: '#f59e0b',
                preConfirm: () => ({
                    month: document.getElementById('swal-month').value,
                    year: document.getElementById('swal-year').value
                })
            });

            if (!formValues) return;

            const monthIdx = Number(formValues.month);
            const year = formValues.year;
            const monthStr = String(monthIdx + 1).padStart(2, '0');
            from = `${year}-${monthStr}-01`;
            const lastDay = new Date(year, monthIdx + 1, 0).getDate();
            to = `${year}-${monthStr}-${String(lastDay).padStart(2, '0')}`;
            periodLabel = `${months[monthIdx]} ${year}`;
        } else {
            const { value: year } = await Swal.fire({
                title: '📆 Pilih Tahun',
                html: `
                    <p style="color:#94a3b8;font-size:12px;margin-bottom:16px">Pilih tahun untuk laporan tahunan</p>
                    <div style="display:flex;flex-direction:column;gap:8px;max-width:280px;margin:0 auto">
                        ${Array.from({ length: 6 }, (_, i) => currentYear - i).map(y => `
                            <div data-year="${y}" class="year-option" style="padding:14px 20px;border-radius:12px;border:2px solid #334155;background:#1e293b;cursor:pointer;display:flex;align-items:center;justify-content:space-between;transition:all .2s ease">
                                <span style="font-size:16px;font-weight:800;color:#f1f5f9">${y}</span>
                                <span style="font-size:11px;color:#64748b;font-weight:600">${y === currentYear ? 'Tahun ini' : ''}</span>
                            </div>
                        `).join('')}
                    </div>
                    <input type="hidden" id="swal-year-val" value="">
                `,
                showCancelButton: true,
                cancelButtonText: 'Batal',
                confirmButtonText: '⚡ Generate PDF',
                confirmButtonColor: '#f59e0b',
                didOpen: () => {
                    const opts = document.querySelectorAll('.year-option');
                    opts.forEach(opt => {
                        opt.addEventListener('click', () => {
                            opts.forEach(o => { o.style.border = '2px solid #334155'; o.style.background = '#1e293b'; });
                            opt.style.border = '2px solid #f59e0b';
                            opt.style.background = '#292524';
                            document.getElementById('swal-year-val').value = opt.dataset.year;
                        });
                    });
                },
                preConfirm: () => {
                    const val = document.getElementById('swal-year-val').value;
                    if (!val) { Swal.showValidationMessage('Pilih tahun terlebih dahulu!'); return false; }
                    return val;
                }
            });

            if (!year) return;
            from = `${year}-01-01`;
            to = `${year}-12-31`;
            periodLabel = `Tahun ${year}`;
        }

        setDateFrom(from);
        setDateTo(to);

        await Swal.fire({
            title: 'Menyiapkan Data...',
            html: `<p style="font-size:13px;color:#94a3b8">Memproses laporan <b style="color:#f59e0b">${tabNames[activeTab]}</b><br/>periode <b style="color:#f1f5f9">${periodLabel}</b></p>`,
            allowOutsideClick: false,
            timer: 1200,
            timerProgressBar: true,
            didOpen: () => Swal.showLoading(),
            showConfirmButton: false,
        });

        handleExportPDF();
    };

    const renderPagination = (tab, total) => {
        const totalPages = Math.ceil(total / PER_PAGE);
        const currentPage = pages[tab];
        if (totalPages <= 1) return null;
        return (
            <div className="px-3.5 py-2.5 bg-slate-50/40 dark:bg-slate-800/20 border-t border-slate-100 dark:border-slate-800 flex items-center justify-between gap-3">
                <p className="text-[11px] font-semibold text-slate-500 tabular-nums">
                    {(currentPage - 1) * PER_PAGE + 1}–{Math.min(currentPage * PER_PAGE, total)} dari {total}
                </p>
                <div className="flex items-center gap-1.5">
                    <button
                        onClick={() => handlePageChange(tab, Math.max(1, currentPage - 1))}
                        disabled={currentPage === 1}
                        className="size-8 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center hover:bg-slate-50 disabled:opacity-30 text-slate-600 dark:text-slate-300"
                    >
                        <FiChevronLeft size={15} />
                    </button>
                    <span className="text-xs font-bold min-w-12 text-center dark:text-white tabular-nums">
                        {currentPage} / {totalPages}
                    </span>
                    <button
                        onClick={() => handlePageChange(tab, Math.min(totalPages, currentPage + 1))}
                        disabled={currentPage === totalPages}
                        className="size-8 rounded-lg bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 flex items-center justify-center hover:bg-slate-50 disabled:opacity-30 text-slate-600 dark:text-slate-300"
                    >
                        <FiChevronRight size={15} />
                    </button>
                </div>
            </div>
        );
    };

    return (
        <div className="p-3 sm:p-5 space-y-4 max-w-[1600px] mx-auto print:space-y-0 print:p-0 print:bg-white dark:print:bg-white print:text-black dark:print:text-black print:min-h-0 print:h-auto print:block">
            {/* Header */}
            <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-xl p-4 flex flex-col lg:flex-row justify-between items-start lg:items-center gap-3 print:hidden">
                <div className="flex items-center gap-3">
                    <div className="size-9 bg-blue-50 dark:bg-blue-900/30 rounded-lg text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                        <FiPieChart size={18} />
                    </div>
                    <div>
                        <h1 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight">Laporan Bisnis</h1>
                        <p className="text-xs text-slate-500">Analisis penjualan, stok master, mutasi, pelanggan & laba rugi</p>
                    </div>
                </div>

                <div className="flex items-center gap-2 w-full lg:w-auto flex-wrap">
                    <button
                        onClick={handleGenerateReport}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-amber-500 hover:bg-amber-600 text-white rounded-lg font-semibold text-xs transition-colors cursor-pointer"
                    >
                        <FiZap size={13} /> Generate PDF
                    </button>
                    <button
                        onClick={() => window.print()}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 rounded-lg font-semibold text-xs hover:bg-slate-50 cursor-pointer"
                    >
                        <FiPrinter size={13} /> Cetak
                    </button>
                    <button
                        onClick={handleExportPDF}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-semibold text-xs transition-colors cursor-pointer"
                    >
                        <FiDownload size={13} /> PDF
                    </button>
                    <button
                        onClick={async () => {
                            try {
                                const res = await api.post('/settings/telegram-report', { type: activeTab === 'products' ? 'stock' : 'daily' });
                                if (res.data.success) {
                                    Swal.fire({ icon: 'success', title: 'Terkirim!', text: 'Laporan berhasil dikirim ke Telegram.', timer: 1500, showConfirmButton: false });
                                }
                            } catch (err) {
                                Swal.fire({ icon: 'error', title: 'Gagal', text: err.response?.data?.message || err.message });
                            }
                        }}
                        className="inline-flex items-center gap-1.5 bg-sky-600 hover:bg-sky-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                    >
                        <FiSend size={13} /> Telegram
                    </button>
                    <button
                        onClick={activeTab === 'profit-loss' ? exportProfitLossExcel :
                            activeTab === 'sales' ? exportSalesExcel :
                                activeTab === 'products' ? exportProductExcel :
                                    activeTab === 'movements' ? exportMovementsExcel :
                                        exportCustomerExcel}
                        className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer"
                    >
                        <FiDownload size={13} /> Excel
                    </button>
                </div>
            </div>

            {!['sales', 'profit-loss'].includes(activeTab) && (
                <div className="hidden print:block border-b-2 border-slate-900 pb-4 mb-6">
                    <h2 className="text-2xl font-black text-slate-900 uppercase tracking-tighter">
                        Laporan {
                            activeTab === 'products' ? 'Stok Produk' :
                                activeTab === 'movements' ? 'Mutasi Stok' :
                                    activeTab === 'customers' ? 'Analisis Pelanggan' :
                                        'Penjualan'
                        }
                    </h2>
                    <p className="text-xs font-bold text-slate-500 mt-1">
                        Periode: {formatDate(dateFrom)} - {formatDate(dateTo)} | Dicetak: {formatDateTime(new Date())}
                    </p>
                </div>
            )}

            {/* Filter Bar */}
            <div className="bg-white dark:bg-slate-900 p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-col lg:flex-row gap-3 justify-between items-start lg:items-center print:hidden">
                <div className="flex gap-1.5 overflow-x-auto w-full lg:w-auto">
                    {[
                        { id: 'sales', label: 'Penjualan', icon: FiShoppingCart },
                        { id: 'products', label: 'Stok Master', icon: FiBox },
                        { id: 'movements', label: 'Mutasi Stok', icon: FiActivity },
                        { id: 'customers', label: 'Pelanggan', icon: FiUsers },
                        { id: 'profit-loss', label: 'Laba Rugi', icon: FiTrendingUp },
                    ].map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id)}
                            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors flex items-center gap-1.5 whitespace-nowrap cursor-pointer ${activeTab === tab.id
                                ? 'bg-blue-600 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                                }`}
                        >
                            <tab.icon size={13} />
                            {tab.label}
                        </button>
                    ))}
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                    <div className="flex items-center gap-2 bg-slate-50 dark:bg-slate-800 px-2.5 h-9 rounded-lg border border-slate-200 dark:border-slate-700">
                        <FiCalendar className="text-slate-400" size={13} />
                        <input
                            aria-label="Dari Tanggal"
                            type="date"
                            value={dateFrom}
                            onChange={e => setDateFrom(e.target.value)}
                            className="bg-transparent border-none text-xs font-semibold text-slate-800 dark:text-white focus:ring-0 cursor-pointer"
                        />
                        <span className="text-slate-400 text-xs">-</span>
                        <input
                            aria-label="Sampai Tanggal"
                            type="date"
                            value={dateTo}
                            onChange={e => setDateTo(e.target.value)}
                            className="bg-transparent border-none text-xs font-semibold text-slate-800 dark:text-white focus:ring-0 cursor-pointer"
                        />
                    </div>
                    {activeTab !== 'profit-loss' && (
                        <ViewModeToggle viewMode={viewMode} onChange={setViewMode} />
                    )}
                </div>
            </div>

            {/* ============ SALES REPORT ============ */}
            {activeTab === 'sales' && (
                <>
                    <div className="space-y-4 print:hidden">
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 tabular-nums">
                            {[
                                { label: 'Total Revenue', value: formatRupiah(totalRevenue), icon: FiDollarSign, bg: 'bg-blue-50 dark:bg-blue-900/20 text-blue-600', sub: 'Gross Income' },
                                { label: 'Transactions', value: totalTrx, icon: FiShoppingCart, bg: 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600', sub: 'Order Count' },
                                { label: 'Avg / Trx', value: formatRupiah(avgTrx), icon: FiTrendingUp, bg: 'bg-sky-50 dark:bg-sky-900/20 text-sky-600', sub: 'Basket Size' },
                                { label: 'Cash Inflow', value: formatRupiah(cashIn), icon: FiArrowUpRight, bg: 'bg-teal-50 dark:bg-teal-900/20 text-teal-600', sub: 'Verified Flow' },
                            ].map((s, i) => (
                                <div key={i} className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                                    <div className={`p-2.5 rounded-lg shrink-0 ${s.bg}`}><s.icon size={16} /></div>
                                    <div className="min-w-0">
                                        <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider truncate">{s.label}</p>
                                        <p className="text-lg font-extrabold text-slate-900 dark:text-white truncate">{s.value}</p>
                                    </div>
                                </div>
                            ))}
                        </div>

                        {paymentBreakdown.length > 0 && (
                            <div className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 print:hidden">
                                <h3 className="text-xs font-bold text-slate-800 dark:text-white uppercase tracking-wider mb-3">Metode Settlement</h3>
                                <div className="flex flex-wrap gap-2.5 tabular-nums">
                                    {paymentBreakdown.map(pb => (
                                        <div key={pb.method} className="px-3.5 py-2 bg-slate-50 dark:bg-slate-800/50 rounded-lg border border-slate-200/70 dark:border-slate-700 min-w-[130px]">
                                            <span className="text-[10px] font-bold text-slate-400 uppercase block">{pb.method}</span>
                                            <span className="text-sm font-extrabold text-slate-900 dark:text-white">{formatRupiah(pb.amount)}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>
                        )}

                        <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
                            <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30">
                                <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                                    Log Transaksi Periode ({transactions.length})
                                </h3>
                            </div>
                            {viewMode === 'card' ? (
                                <div className="p-3.5">
                                    {transactions.length === 0 ? (
                                        <div className="py-10 text-center text-slate-400 text-xs">Belum ada data transaksi di periode ini</div>
                                    ) : (
                                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                                            {paginatedSales.map(t => {
                                                const tLower = (t.type || '').toLowerCase();
                                                const typeLabel = (tLower === 'service' || tLower === 'fotocopy') ? 'Cetak'
                                                    : tLower === 'service_order' ? 'Service Mesin'
                                                        : (tLower === 'atk' || tLower === 'kasir') ? 'Kasir'
                                                            : tLower.includes('atk +') ? t.type.replace(/atk/i, 'Kasir').replace(/ATK/i, 'Kasir')
                                                                : (t.type || '-');
                                                return (
                                                    <div key={t.id} className="bg-slate-50/70 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-2">
                                                        <div className="flex items-start justify-between gap-2">
                                                            <div className="min-w-0">
                                                                <span className="text-xs font-bold text-blue-600 dark:text-blue-400 tabular-nums block">{t.invoiceNo}</span>
                                                                <span className="text-[10px] text-slate-400 tabular-nums">{formatDate(t.date)} · {new Date(t.date || t.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
                                                            </div>
                                                            <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[10px] font-semibold text-slate-600 dark:text-slate-300 uppercase shrink-0">{typeLabel}</span>
                                                        </div>
                                                        <p className="text-xs font-semibold text-slate-900 dark:text-white truncate">{t.customerName || 'Pelanggan Umum'}</p>
                                                        <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-xs">
                                                            <span className="text-[11px] font-semibold text-slate-500 uppercase">{t.paymentType || t.paymentMethod} · {t.userName}</span>
                                                            <span className="font-bold text-emerald-600 tabular-nums">{formatRupiah(t.total)}</span>
                                                        </div>
                                                    </div>
                                                );
                                            })}
                                        </div>
                                    )}
                                </div>
                            ) : (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse">
                                    <thead>
                                        <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-500 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800">
                                            <th className="py-2.5 px-3">No Invoice</th>
                                            <th className="py-2.5 px-3">Waktu</th>
                                            <th className="py-2.5 px-3">Pelanggan</th>
                                            <th className="py-2.5 px-3">Tipe Order</th>
                                            <th className="py-2.5 px-3 text-right">Total</th>
                                            <th className="py-2.5 px-3">Payment</th>
                                            <th className="py-2.5 px-3 text-right">Petugas</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                                        {paginatedSales.map(t => (
                                            <tr key={t.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                                                <td className="py-2.5 px-3 font-bold text-blue-600 dark:text-blue-400 tabular-nums">{t.invoiceNo}</td>
                                                <td className="py-2.5 px-3 tabular-nums text-slate-600 dark:text-slate-300">
                                                    {formatDate(t.date)} <span className="text-[11px] text-slate-400">{new Date(t.date || t.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
                                                </td>
                                                <td className="py-2.5 px-3 font-semibold text-slate-900 dark:text-white">{t.customerName || 'Pelanggan Umum'}</td>
                                                <td className="py-2.5 px-3">
                                                    <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 text-[11px] font-semibold text-slate-600 dark:text-slate-300 uppercase">
                                                        {(() => {
                                                            const tLower = (t.type || '').toLowerCase();
                                                            if (tLower === 'service' || tLower === 'fotocopy') return 'Cetak';
                                                            if (tLower === 'service_order') return 'Service Mesin';
                                                            if (tLower === 'atk' || tLower === 'kasir') return 'Kasir';
                                                            if (tLower.includes('atk +')) return t.type.replace(/atk/i, 'Kasir').replace(/ATK/i, 'Kasir');
                                                            return t.type || '-';
                                                        })()}
                                                    </span>
                                                </td>
                                                <td className="py-2.5 px-3 text-right font-bold text-emerald-600 tabular-nums">{formatRupiah(t.total)}</td>
                                                <td className="py-2.5 px-3 text-[11px] font-semibold text-slate-500 uppercase">{t.paymentType || t.paymentMethod}</td>
                                                <td className="py-2.5 px-3 text-right text-[11px] text-slate-500">{t.userName}</td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                                {transactions.length === 0 && (
                                    <div className="py-10 text-center text-slate-400 text-xs">Belum ada data transaksi di periode ini</div>
                                )}
                            </div>
                            )}
                            {renderPagination('sales', transactions.length)}
                        </div>
                    </div>

                    {/* --- PRINT ONLY SALES REPORT (A4 FORMAT) --- */}
                    <PrintReportLayout
                        id="print-sales"
                        title="Laporan Penjualan"
                        period={dateFrom === dateTo ? formatDate(dateFrom) : `${formatDate(dateFrom)} - ${formatDate(dateTo)}`}
                        printedBy="Admin / Kasir"
                        storeInfo={storeInfo}
                    >
                        {/* DATA TABLE */}
                        <section className="mb-10">
                            <h3 className="font-bold text-gray-800 mb-4 border-l-4 border-black pl-3 uppercase tracking-widest text-sm">Rincian Transaksi</h3>
                            <table className="print-table">
                                <thead>
                                    <tr>
                                        <th className="w-1/6">ID TRX</th>
                                        <th className="w-1/6">Waktu</th>
                                        <th>Pelanggan</th>
                                        <th className="text-center w-1/6">Tipe</th>
                                        <th className="text-right w-1/5">Nilai (Rp)</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {transactions.map((t, idx) => (
                                        <tr key={t.id || idx}>
                                            <td className="font-mono text-gray-500 font-semibold">{t.invoiceNo}</td>
                                            <td className="text-gray-800 font-medium">{new Date(t.date || t.createdAt).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</td>
                                            <td className="font-bold text-gray-900 text-sm uppercase">{t.customerName || 'Umum'}</td>
                                            <td className="text-center">
                                                <span className="font-bold uppercase tracking-wider text-[10px] text-gray-600">{t.type}</span>
                                            </td>
                                            <td className="text-right font-black text-gray-900 text-sm">{formatRupiah(t.total)}</td>
                                        </tr>
                                    ))}
                                    {transactions.length === 0 && (
                                        <tr>
                                            <td colSpan="5" className="py-8 text-center italic text-gray-500">Tidak ada transaksi pada periode ini.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </section>

                        {/* BOTTOM RECAP */}
                        <section className="flex break-inside-avoid">
                            <div className="w-1/2 pr-8">
                                <h3 className="font-bold text-gray-800 mb-4 border-l-4 border-gray-400 pl-3 uppercase tracking-widest text-sm">Metode Pembayaran</h3>
                                <table className="print-table w-full">
                                    <tbody>
                                        {paymentBreakdown.map((pb, idx) => (
                                            <tr key={idx}>
                                                <td className="text-gray-700 font-bold uppercase tracking-wider text-[10px]">{pb.method}</td>
                                                <td className="text-right font-black text-gray-900">{formatRupiah(pb.amount)}</td>
                                            </tr>
                                        ))}
                                        {paymentBreakdown.length === 0 && (
                                            <tr><td colSpan="2" className="py-4 text-gray-500 italic text-center">Belum ada data pembayaran</td></tr>
                                        )}
                                    </tbody>
                                </table>
                            </div>

                            <div className="w-1/2 pl-8 border-l-2 border-gray-300">
                                <h3 className="font-bold text-gray-800 mb-5 uppercase text-right tracking-widest text-sm">Rekapitulasi</h3>
                                <div className="flex justify-between py-1.5">
                                    <span className="text-gray-600 font-bold uppercase tracking-widest text-[10px]">Subtotal Penjualan</span>
                                    <span className="font-semibold text-gray-800 text-sm">{formatRupiah(totalRevenue + (transactions.reduce((s, t) => s + (t.discount || 0), 0)))}</span>
                                </div>
                                <div className="flex justify-between py-1.5">
                                    <span className="text-red-600 font-bold uppercase tracking-widest text-[10px]">Diskon Diberikan</span>
                                    <span className="font-semibold text-red-600 text-sm">- {formatRupiah(transactions.reduce((s, t) => s + (t.discount || 0), 0))}</span>
                                </div>
                                <div className="flex justify-between py-4 mt-4 border-t-4 border-black">
                                    <span className="font-black text-gray-900 text-lg uppercase tracking-widest">Net Sales</span>
                                    <span className="font-black text-gray-900 text-2xl">{formatRupiah(totalRevenue)}</span>
                                </div>
                            </div>
                        </section>
                    </PrintReportLayout>
                </>
            )}

            {/* ============ PRODUCT REPORT ============ */}
            {activeTab === 'products' && (
                <>
                    <div className="space-y-4 print:hidden">
                        <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 tabular-nums">
                            {[
                                { label: 'Inventory SKU', value: allProducts.length, icon: FiBox, bg: 'bg-blue-50 dark:bg-blue-900/20 text-blue-600' },
                                { label: 'Inventory Value', value: formatRupiah(totalStockValue), icon: FiDollarSign, bg: 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600' },
                                { label: 'Low Stocks', value: lowStockProducts.length, icon: FiAlertTriangle, bg: lowStockProducts.length > 0 ? 'bg-rose-50 dark:bg-rose-900/20 text-rose-600' : 'bg-slate-100 dark:bg-slate-800 text-slate-500' },
                                { label: 'Active SKUs', value: productSales.length, icon: FiTrendingUp, bg: 'bg-sky-50 dark:bg-sky-900/20 text-sky-600' },
                            ].map((s, i) => (
                                <div key={i} className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                                    <div className={`p-2.5 rounded-lg shrink-0 ${s.bg}`}><s.icon size={16} /></div>
                                    <div className="min-w-0">
                                        <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider truncate">{s.label}</p>
                                        <p className="text-lg font-extrabold text-slate-900 dark:text-white truncate">{s.value}</p>
                                    </div>
                                </div>
                            ))}
                        </div>

                        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
                            <div className="lg:col-span-5 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden h-fit">
                                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-amber-50/40 dark:bg-amber-900/10">
                                    <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">Top 10 Produk Terlaris</h3>
                                </div>
                                <div className="divide-y divide-slate-100 dark:divide-slate-800">
                                    {productSales.slice(0, 10).map((ps, i) => (
                                        <div key={i} className="px-4 py-2.5 flex items-center justify-between gap-2 hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                                            <div className="flex items-center gap-2.5 min-w-0">
                                                <span className="text-xs font-bold text-slate-400 w-4 tabular-nums">{i + 1}.</span>
                                                <div className="min-w-0">
                                                    <p className="text-xs font-bold text-slate-900 dark:text-white truncate">{ps.name}</p>
                                                    <p className="text-[11px] text-slate-500 tabular-nums">{ps.qty} unit terjual</p>
                                                </div>
                                            </div>
                                            <span className="text-xs font-bold text-emerald-600 tabular-nums shrink-0">{formatRupiah(ps.revenue)}</span>
                                        </div>
                                    ))}
                                </div>
                            </div>

                            <div className="lg:col-span-7 bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden print:hidden">
                                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30">
                                    <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                                        <FiActivity className="text-blue-600" /> Database Master SKU ({allProducts.length})
                                    </h3>
                                </div>
                                {viewMode === 'card' ? (
                                    <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                        {paginatedProducts.map(p => (
                                            <div key={p.id} className="bg-slate-50/70 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3 flex flex-col justify-between gap-2">
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <span className="text-[10px] font-semibold text-slate-400 tabular-nums block">{p.code}</span>
                                                        <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">{p.name}</h4>
                                                    </div>
                                                    <span className={`text-xs font-bold tabular-nums shrink-0 ${p.stock <= (p.minStock || 0) ? 'text-rose-600' : 'text-slate-800 dark:text-white'}`}>
                                                        {p.stock} <span className="text-[10px] text-slate-400 font-normal">{p.unit}</span>
                                                    </span>
                                                </div>
                                                <div className="pt-1.5 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-xs">
                                                    <span className="text-[11px] text-slate-400">Valuasi</span>
                                                    <span className="font-bold text-blue-600 tabular-nums">{formatRupiah(p.sellPrice * p.stock)}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-500 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800">
                                                <th className="py-2.5 px-3">Kode</th>
                                                <th className="py-2.5 px-3">Nama Produk</th>
                                                <th className="py-2.5 px-3 text-right">Stok</th>
                                                <th className="py-2.5 px-3 text-right">Valuasi</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs tabular-nums">
                                            {paginatedProducts.map(p => (
                                                <tr key={p.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                                                    <td className="py-2.5 px-3 text-slate-500 font-semibold">{p.code}</td>
                                                    <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">{p.name}</td>
                                                    <td className={`py-2.5 px-3 text-right font-bold ${p.stock <= (p.minStock || 0) ? 'text-rose-600' : 'text-slate-800 dark:text-white'}`}>
                                                        {p.stock} <span className="text-[11px] text-slate-400 font-normal">{p.unit}</span>
                                                    </td>
                                                    <td className="py-2.5 px-3 text-right font-bold text-blue-600">{formatRupiah(p.sellPrice * p.stock)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                )}
                                {renderPagination('products', allProducts.length)}
                            </div>
                        </div>
                    </div>

                    {/* --- PRINT ONLY PRODUCT REPORT (A4 FORMAT) --- */}
                    <PrintReportLayout
                        id="print-products"
                        title="Laporan Stok Produk"
                        printedBy="Admin Gudang"
                        storeInfo={storeInfo}
                    >
                        {/* DATA TABLE */}
                        <section className="mb-10">
                            <h3 className="font-bold text-gray-800 mb-4 border-l-4 border-black pl-3 uppercase tracking-widest text-sm">Daftar Inventori Master</h3>
                            <table className="print-table">
                                <thead>
                                    <tr>
                                        <th className="w-1/6">Kode / SKU</th>
                                        <th>Nama Produk</th>
                                        <th className="text-center w-1/6">Sisa Stok</th>
                                        <th className="text-right w-1/5">Nilai (Rp)</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {allProducts.map((p, idx) => (
                                        <tr key={p.id || idx}>
                                            <td className="font-mono text-gray-500 font-semibold">{p.code}</td>
                                            <td className="text-gray-900 font-bold text-sm uppercase">{p.name}</td>
                                            <td className="text-center">
                                                <span className={`font-black text-sm ${p.stock <= (p.minStock || 0) ? 'text-rose-600' : 'text-gray-900'}`}>{p.stock}</span>
                                                <span className="text-[10px] font-bold text-gray-500 uppercase tracking-widest ml-1">{p.unit}</span>
                                            </td>
                                            <td className="text-right font-black text-gray-900 text-sm">{formatRupiah((p.sellPrice || 0) * (p.stock || 0))}</td>
                                        </tr>
                                    ))}
                                    {allProducts.length === 0 && (
                                        <tr>
                                            <td colSpan="4" className="py-8 text-center italic text-gray-500">Tidak ada data produk.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </section>
                    </PrintReportLayout>
                </>
            )
            }

            {/* ============ STOCK MOVEMENTS REPORT ============ */}
            {activeTab === 'movements' && (
                <div className="space-y-4">
                    <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden print:hidden">
                        <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30">
                            <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                                Log Mutasi Stok ({stockMovements.length})
                            </h3>
                        </div>
                        {viewMode === 'card' ? (
                            <div className="p-3.5">
                                {stockMovements.length === 0 ? (
                                    <div className="py-10 text-center text-slate-400 text-xs">Belum ada data mutasi stok</div>
                                ) : (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                                        {paginatedMovements.map((sm, i) => (
                                            <div key={sm.id || i} className="bg-slate-50/70 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-2">
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">{sm.product_name}</h4>
                                                        <span className="text-[10px] text-slate-400 tabular-nums">{sm.product_code}</span>
                                                    </div>
                                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${sm.type === 'in' ? 'bg-emerald-50 text-emerald-700' : sm.type === 'out' ? 'bg-rose-50 text-rose-700' : 'bg-blue-50 text-blue-700'}`}>
                                                        {sm.type === 'in' ? 'Masuk' : sm.type === 'out' ? 'Keluar' : 'Penyesuaian'}
                                                    </span>
                                                </div>
                                                <p className="text-[11px] text-slate-500 line-clamp-2">{sm.notes || sm.reference || '-'}</p>
                                                <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-xs tabular-nums">
                                                    <span className="text-[11px] text-slate-400">{formatDate(sm.date)} · {new Date(sm.date).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
                                                    <span className="font-bold text-slate-900 dark:text-white">{sm.qty} {sm.unit}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </div>
                        ) : (
                        <div className="overflow-x-auto print:overflow-visible">
                            <table className="w-full text-left border-collapse">
                                <thead>
                                    <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-500 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800">
                                        <th className="py-2.5 px-3">Waktu</th>
                                        <th className="py-2.5 px-3">Produk</th>
                                        <th className="py-2.5 px-3">Tipe</th>
                                        <th className="py-2.5 px-3 text-right">Qty</th>
                                        <th className="py-2.5 px-3">Referensi</th>
                                        <th className="py-2.5 px-3">Catatan</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs">
                                    {paginatedMovements.map((sm, i) => (
                                        <tr key={sm.id || i} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                                            <td className="py-2.5 px-3 tabular-nums text-slate-600 dark:text-slate-300">
                                                {formatDate(sm.date)} <span className="text-[11px] text-slate-400">{new Date(sm.date).toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' })}</span>
                                            </td>
                                            <td className="py-2.5 px-3">
                                                <p className="font-bold text-slate-900 dark:text-white">{sm.product_name}</p>
                                                <p className="text-[11px] text-slate-400">{sm.product_code}</p>
                                            </td>
                                            <td className="py-2.5 px-3">
                                                <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${sm.type === 'in' ? 'bg-emerald-50 text-emerald-700' : sm.type === 'out' ? 'bg-rose-50 text-rose-700' : 'bg-blue-50 text-blue-700'}`}>
                                                    {sm.type === 'in' ? 'Masuk' : sm.type === 'out' ? 'Keluar' : 'Penyesuaian'}
                                                </span>
                                            </td>
                                            <td className="py-2.5 px-3 text-right font-bold tabular-nums">{sm.qty} {sm.unit}</td>
                                            <td className="py-2.5 px-3 text-slate-500">{sm.reference || '-'}</td>
                                            <td className="py-2.5 px-3 text-slate-400">{sm.notes || '-'}</td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                            {stockMovements.length === 0 && (
                                <div className="py-10 text-center text-slate-400 text-xs">Belum ada data mutasi stok</div>
                            )}
                        </div>
                        )}
                        {renderPagination('movements', stockMovements.length)}
                    </div>

                    {/* --- PRINT ONLY MOVEMENTS REPORT (A4 FORMAT) --- */}
                    <PrintReportLayout
                        id="print-movements"
                        title="Laporan Mutasi Stok"
                        period={dateFrom === dateTo ? formatDate(dateFrom) : `${formatDate(dateFrom)} - ${formatDate(dateTo)}`}
                        printedBy="Logistik / Gudang"
                        storeInfo={storeInfo}
                    >
                        <section className="mb-10">
                            <h3 className="font-bold text-gray-800 mb-4 border-l-4 border-black pl-3 uppercase tracking-widest text-sm">Riwayat Mutasi Barang</h3>
                            <table className="print-table">
                                <thead>
                                    <tr>
                                        <th className="w-1/6">Waktu</th>
                                        <th>Nama Produk</th>
                                        <th className="text-center w-1/6">Tipe</th>
                                        <th className="text-center w-1/6">Qty</th>
                                        <th className="w-1/4">Referensi</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {allStockMovements.map((sm, idx) => (
                                        <tr key={sm.id || idx}>
                                            <td className="text-gray-600 text-[10px] uppercase font-bold">{formatDateTime(sm.date)}</td>
                                            <td>
                                                <p className="font-black text-gray-900 text-sm uppercase">{sm.product_name}</p>
                                                <p className="text-[10px] text-gray-500 font-mono tracking-tighter uppercase font-bold">{sm.product_code}</p>
                                            </td>
                                            <td className="text-center">
                                                <span className={`font-black uppercase tracking-wider text-[10px] ${sm.type === 'in' ? 'text-emerald-600' : sm.type === 'out' ? 'text-rose-600' : 'text-blue-600'}`}>
                                                    {sm.type === 'in' ? 'MASUK' : sm.type === 'out' ? 'KELUAR' : 'ADJUST'}
                                                </span>
                                            </td>
                                            <td className="text-center font-black text-gray-900">{sm.qty}</td>
                                            <td className="text-gray-600 text-[10px] italic font-bold">{sm.reference || '-'}</td>
                                        </tr>
                                    ))}
                                    {allStockMovements.length === 0 && (
                                        <tr>
                                            <td colSpan="5" className="py-8 text-center italic text-gray-500 font-bold uppercase tracking-widest">Tidak ada data mutasi pda periode ini.</td>
                                        </tr>
                                    )}
                                </tbody>
                            </table>
                        </section>
                    </PrintReportLayout>
                </div>
            )}

            {/* ============ CUSTOMER REPORT ============ */}
            {
                activeTab === 'customers' && (
                    <>
                        <div className="space-y-4 print:hidden">
                            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 tabular-nums">
                                {[
                                    { label: 'Verified Partners', value: allCustomers.length, icon: FiUsers, bg: 'bg-blue-50 dark:bg-blue-900/20 text-blue-600' },
                                    { label: 'Accumulated Spend', value: formatRupiah(allCustomers.reduce((s, c) => s + Number(c.totalSpend || 0), 0)), icon: FiDollarSign, bg: 'bg-emerald-50 dark:bg-emerald-900/20 text-emerald-600' },
                                    { label: 'Service Volume', value: allCustomers.reduce((s, c) => s + Number(c.totalTrx || 0), 0), icon: FiShoppingCart, bg: 'bg-sky-50 dark:bg-sky-900/20 text-sky-600' },
                                    { label: 'Corporate Accounts', value: allCustomers.filter(c => c.type === 'corporate').length, icon: FiPieChart, bg: 'bg-amber-50 dark:bg-amber-900/20 text-amber-600' },
                                ].map((s, i) => (
                                    <div key={i} className="bg-white dark:bg-slate-900 p-4 rounded-xl border border-slate-200 dark:border-slate-800 flex items-center gap-3">
                                        <div className={`p-2.5 rounded-lg shrink-0 ${s.bg}`}><s.icon size={16} /></div>
                                        <div className="min-w-0">
                                            <p className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider truncate">{s.label}</p>
                                            <p className="text-lg font-extrabold text-slate-900 dark:text-white truncate">{s.value}</p>
                                        </div>
                                    </div>
                                ))}
                            </div>

                            <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden print:hidden">
                                <div className="px-4 py-3 border-b border-slate-100 dark:border-slate-800 bg-slate-50/60 dark:bg-slate-800/30">
                                    <h3 className="text-xs font-bold text-slate-900 dark:text-white uppercase tracking-wider">
                                        Analisis Pelanggan ({allCustomers.length})
                                    </h3>
                                </div>
                                {viewMode === 'card' ? (
                                    <div className="p-3.5 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
                                        {paginatedCustomers.map(c => (
                                            <div key={c.id} className="bg-slate-50/70 dark:bg-slate-900/50 rounded-xl border border-slate-200/80 dark:border-slate-800 p-3.5 flex flex-col justify-between gap-2.5">
                                                <div className="flex items-start justify-between gap-2">
                                                    <div className="min-w-0">
                                                        <h4 className="text-xs font-bold text-slate-900 dark:text-white truncate">{c.name}</h4>
                                                        <p className="text-[11px] text-slate-400 truncate">{c.company || 'Private Client'}</p>
                                                    </div>
                                                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase shrink-0 ${c.type === 'corporate' ? 'bg-amber-50 dark:bg-amber-900/20 text-amber-600' : 'bg-blue-50 dark:bg-blue-900/20 text-blue-600'}`}>
                                                        {c.type}
                                                    </span>
                                                </div>
                                                <p className="text-xs text-slate-500 tabular-nums">{c.phone || '-'}</p>
                                                <div className="pt-2 border-t border-slate-200/70 dark:border-slate-800 flex items-center justify-between text-xs tabular-nums">
                                                    <span className="font-bold text-slate-700 dark:text-slate-200">{c.totalTrx || 0} Trx</span>
                                                    <span className="font-bold text-emerald-600">{formatRupiah(c.totalSpend || 0)}</span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                ) : (
                                <div className="overflow-x-auto">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="text-[11px] font-bold uppercase tracking-wider text-slate-500 bg-slate-50 dark:bg-slate-800/60 border-b border-slate-100 dark:border-slate-800">
                                                <th className="py-2.5 px-3">Nama Pelanggan</th>
                                                <th className="py-2.5 px-3">Kontak</th>
                                                <th className="py-2.5 px-3">Kategori</th>
                                                <th className="py-2.5 px-3 text-right">Transaksi</th>
                                                <th className="py-2.5 px-3 text-right">Total Belanja</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-100 dark:divide-slate-800 text-xs tabular-nums">
                                            {paginatedCustomers.map(c => (
                                                <tr key={c.id} className="hover:bg-slate-50/60 dark:hover:bg-slate-800/30">
                                                    <td className="py-2.5 px-3">
                                                        <p className="font-bold text-slate-900 dark:text-white">{c.name}</p>
                                                        <p className="text-[11px] text-slate-400">{c.company || 'Private Client'}</p>
                                                    </td>
                                                    <td className="py-2.5 px-3 text-slate-500">{c.phone || '-'}</td>
                                                    <td className="py-2.5 px-3">
                                                        <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase ${c.type === 'corporate' ? 'bg-amber-50 dark:bg-amber-900/20 text-amber-600' : 'bg-blue-50 dark:bg-blue-900/20 text-blue-600'}`}>
                                                            {c.type}
                                                        </span>
                                                    </td>
                                                    <td className="py-2.5 px-3 text-right font-bold">{c.totalTrx || 0} Trx</td>
                                                    <td className="py-2.5 px-3 text-right font-bold text-emerald-600">{formatRupiah(c.totalSpend || 0)}</td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                                )}
                                {renderPagination('customers', allCustomers.length)}
                            </div>
                        </div>

                        {/* --- PRINT ONLY CUSTOMER REPORT (A4 FORMAT) --- */}
                        <PrintReportLayout
                            id="print-customers"
                            title="Laporan Pelanggan"
                            printedBy="Admin Marketer"
                            storeInfo={storeInfo}
                        >
                            {/* DATA TABLE */}
                            <section className="mb-10">
                                <h3 className="font-bold text-gray-800 mb-4 border-l-4 border-black pl-3 uppercase tracking-widest text-sm">Daftar Klien Eksekutif</h3>
                                <table className="print-table">
                                    <thead>
                                        <tr>
                                            <th>Nama Partner / Klien</th>
                                            <th className="w-1/6">Kontak</th>
                                            <th className="text-center w-1/6">Tipe</th>
                                            <th className="text-center w-1/6">Pesanan</th>
                                            <th className="text-right w-1/5">Nilai Belanja (Rp)</th>
                                        </tr>
                                    </thead>
                                    <tbody>
                                        {allCustomers.map((c, idx) => (
                                            <tr key={c.id || idx}>
                                                <td>
                                                    <p className="font-black text-gray-900 text-sm uppercase">{c.name}</p>
                                                    <p className="text-[10px] font-bold text-gray-500 uppercase tracking-widest mt-0.5">{c.company || 'Private Client'}</p>
                                                </td>
                                                <td className="text-gray-600 font-mono font-semibold">{c.phone || '-'}</td>
                                                <td className="text-center">
                                                    <span className="font-bold text-[10px] text-gray-600 uppercase tracking-wider">{c.type}</span>
                                                </td>
                                                <td className="text-center font-black text-gray-900">{c.totalTrx || 0}</td>
                                                <td className="text-right font-black text-emerald-700 text-sm">{formatRupiah(c.totalSpend || 0)}</td>
                                            </tr>
                                        ))}
                                        {allCustomers.length === 0 && (
                                            <tr>
                                                <td colSpan="5" className="py-8 text-center italic text-gray-500">Tidak ada data pelanggan.</td>
                                            </tr>
                                        )}
                                    </tbody>
                                </table>
                            </section>
                        </PrintReportLayout>
                    </>
                )
            }

            {/* ============ PROFIT LOSS REPORT ============ */}
            {
                activeTab === 'profit-loss' && (
                    <ProfitLossContent dateFrom={dateFrom} dateTo={dateTo} storeInfo={storeInfo} />
                )
            }

            {/* Footer */}
            <div className="flex flex-wrap justify-between items-center bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 px-4 py-2.5 rounded-xl gap-2 text-[11px] text-slate-500 dark:text-slate-400 print:hidden shadow-xs">
                <span>Intelligence Reporting Core V4.2 • Reconciled with live database</span>
                <span className="inline-flex items-center gap-1.5 text-emerald-400 font-semibold">
                    <span className="size-1.5 bg-emerald-500 rounded-full animate-pulse" /> Active & Secured
                </span>
            </div>
        </div>
    );
}
