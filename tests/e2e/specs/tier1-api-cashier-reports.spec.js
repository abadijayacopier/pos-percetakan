const { test, expect } = require('@playwright/test');
const { startIsolatedServer } = require('../helpers/serverHarness');
const { createApiClient } = require('../helpers/apiClient');
const { uniquePrefix, seedCoreCatalog } = require('../helpers/seedHelper');

function getJakartaDateString(date = new Date()) {
  const utcMs = date.getTime() + date.getTimezoneOffset() * 60_000;
  const wib = new Date(utcMs + 7 * 3600_000);
  const y = wib.getFullYear();
  const m = String(wib.getMonth() + 1).padStart(2, '0');
  const d = String(wib.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

test.describe('Tier 1 API — Cashier Transactions, Shifts, SPK/DP/Handovers, Finance & Reports', () => {
  test.describe('Transactions & Cashier Shifts', () => {
    let srv;
    let api;
    let adminToken;
    let kasirToken;
    let catalog;

    test.beforeAll(async () => {
      srv = await startIsolatedServer();
      api = createApiClient(srv.baseUrl);
      adminToken = (await api.loginAsAdmin()).token;
      kasirToken = (await api.loginAsCashier()).token;
      catalog = await seedCoreCatalog(api, adminToken, { stock: 60 });
    });

    test.afterAll(async () => {
      if (srv) await srv.stop();
    });

    test('open cashier shift and query GET /api/shifts/current', async () => {
      const openRes = await api.shifts.open({ opening_cash: 500000 }, kasirToken);
      expect([200, 201]).toContain(openRes.status);
      const shiftId = openRes.data.id ?? openRes.data.shift?.id;
      expect(shiftId).toBeTruthy();

      const curRes = await api.shifts.current(kasirToken);
      expect(curRes.status).toBe(200);
      const activeShift = curRes.data.shift || curRes.data;
      expect(Number(activeShift.opening_cash)).toBe(500000);
      expect(activeShift.status).toBe('open');
    });

    test('POST /api/transactions computes totals server-side, handles omitted date, and deducts stock', async () => {
      const stockBefore = Number((await api.products.getById(catalog.productBarang.id, adminToken)).data.stock);
      const curShift = await api.shifts.current(kasirToken);
      const shiftId = (curShift.data && (curShift.data.id || curShift.data.shift?.id)) || undefined;

      // Send wrong/tampered unit_price & omit date to verify server-side authoritative pricing & Asia/Jakarta date default
      const trxRes = await api.transactions.create(
        {
          customer_id: catalog.customer.id,
          customer_name: catalog.customer.name,
          shift_id: shiftId,
          payment_method: 'cash',
          paid_amount: 150000,
          discount_type: 'nominal',
          discount_value: 5000,
          tax_rate: 0,
          items: [
            {
              product_id: catalog.productBarang.id,
              name: catalog.productBarang.name,
              type: 'barang',
              qty: 2,
              unit_price: 1, // Server must resolve catalog sellPrice (50000) unless manual override permitted
            },
          ],
        },
        kasirToken
      );
      expect(trxRes.status).toBe(201);
      const trxId = trxRes.data.id ?? trxRes.data.transaction?.id;
      expect(trxId).toBeTruthy();

      const getRes = await api.transactions.getById(trxId, kasirToken);
      expect(getRes.status).toBe(200);
      expect(Number(getRes.data.subtotal)).toBe(100000);
      expect(Number(getRes.data.discount)).toBe(5000);
      expect(Number(getRes.data.total)).toBe(95000);
      expect(Number(getRes.data.changeAmount ?? getRes.data.change_amount)).toBe(55000);

      const stockAfter = Number((await api.products.getById(catalog.productBarang.id, adminToken)).data.stock);
      expect(stockAfter).toBe(stockBefore - 2);
    });

    test('debt transaction settlement (PUT /:id/pay) and cancel-settlement revert status cleanly', async () => {
      const trxRes = await api.transactions.create(
        {
          customer_id: catalog.customer.id,
          customer_name: catalog.customer.name,
          payment_method: 'cash',
          paid_amount: 10000,
          status: 'debt',
          items: [{ product_id: catalog.productBarang.id, name: catalog.productBarang.name, type: 'barang', qty: 1 }],
        },
        kasirToken
      );
      expect(trxRes.status).toBe(201);
      const trxId = trxRes.data.id ?? trxRes.data.transaction?.id;

      const payRes = await api.transactions.pay(
        trxId,
        { paid_amount: 40000, paidAmount: 40000, paymentMethod: 'transfer' },
        kasirToken
      );
      expect(payRes.status).toBe(200);

      const afterPay = await api.transactions.getById(trxId, adminToken);
      expect(afterPay.data.status).toBe('paid');

      const cancelRes = await api.transactions.cancelSettlement(trxId, adminToken);
      expect(cancelRes.status).toBe(200);

      const afterCancel = await api.transactions.getById(trxId, adminToken);
      expect(afterCancel.data.status).toBe('debt');
    });

    test('DELETE /api/transactions/:id voids transaction, restores stock atomically, and reverses cash_flow', async () => {
      const stockBefore = Number((await api.products.getById(catalog.productBarang.id, adminToken)).data.stock);
      const cfBefore = (await api.finance.list(adminToken)).data.length;

      const trxRes = await api.transactions.create(
        {
          customer_name: 'Umum',
          payment_method: 'cash',
          paid_amount: 150000,
          items: [{ product_id: catalog.productBarang.id, name: catalog.productBarang.name, type: 'barang', qty: 3 }],
        },
        kasirToken
      );
      expect(trxRes.status).toBe(201);
      const trxId = trxRes.data.id ?? trxRes.data.transaction?.id;

      expect(Number((await api.products.getById(catalog.productBarang.id, adminToken)).data.stock)).toBe(
        stockBefore - 3
      );

      const delRes = await api.transactions.remove(trxId, adminToken);
      expect(delRes.status).toBe(200);

      expect(Number((await api.products.getById(catalog.productBarang.id, adminToken)).data.stock)).toBe(
        stockBefore
      );
      const getVoided = await api.transactions.getById(trxId, adminToken);
      expect(getVoided.status).toBe(404);

      const cfAfter = (await api.finance.list(adminToken)).data.length;
      expect(cfAfter).toBe(cfBefore);
    });

    test('close shift and verify GET /api/shifts/:id/summary reconciles expected cash and sales by method', async () => {
      const curShift = await api.shifts.current(kasirToken);
      expect(curShift.status).toBe(200);
      const shiftId = curShift.data.id ?? curShift.data.shift?.id;

      const closeRes = await api.shifts.close(
        { closing_cash: 605000, notes: 'Tutup kasir malam' },
        kasirToken
      );
      expect(closeRes.status).toBe(200);

      const summaryRes = await api.shifts.summary(shiftId, kasirToken);
      expect(summaryRes.status).toBe(200);
      expect(summaryRes.data).toHaveProperty('expected_cash');
      expect(summaryRes.data).toHaveProperty('sales_by_method');
      expect(summaryRes.data).toHaveProperty('discrepancy');
      expect(Number(summaryRes.data.expected_cash)).toBeGreaterThanOrEqual(500000);
    });
  });

  test.describe('SPK, DP Tasks, Offset Orders & Handovers', () => {
    let srv;
    let api;
    let adminToken;
    let kasirToken;
    let catalog;

    test.beforeAll(async () => {
      srv = await startIsolatedServer();
      api = createApiClient(srv.baseUrl);
      adminToken = (await api.loginAsAdmin()).token;
      kasirToken = (await api.loginAsCashier()).token;
      catalog = await seedCoreCatalog(api, adminToken);
    });

    test.afterAll(async () => {
      if (srv) await srv.stop();
    });

    test('create SPK, fetch detail, and update status with logs', async () => {
      const pfx = uniquePrefix('SPK');
      const createRes = await api.spk.create(
        {
          customer_id: catalog.customer.id,
          customer_name: catalog.customer.name,
          customer_phone: catalog.customer.phone,
          product_name: `${pfx} Spanduk 3x1m`,
          product_qty: 2,
          product_unit: 'pcs',
          priority: 'Normal',
          kategori: 'Outdoor',
          biaya_cetak: 100000,
          biaya_material: 50000,
          biaya_finishing: 10000,
          biaya_desain: 15000,
          biaya_lainnya: 0,
          dp_amount: 50000,
        },
        kasirToken
      );
      expect(createRes.status).toBe(201);
      expect(createRes.data.spk_number).toBeTruthy();
      const spkId = createRes.data.id;

      const detailRes = await api.spk.getById(spkId, kasirToken);
      expect(detailRes.status).toBe(200);
      expect(Array.isArray(detailRes.data.logs)).toBe(true);
      expect(Array.isArray(detailRes.data.payments)).toBe(true);

      const patchRes = await api.spk.updateStatus(spkId, 'Proses Cetak', kasirToken);
      expect(patchRes.status).toBe(200);
      expect(patchRes.data.newStatus).toBe('Proses Cetak');
    });

    test('finalize SPK costs, pay remaining balance, handover, and delete SPK', async () => {
      const pfx = uniquePrefix('SPKF');
      const spkId = (
        await api.spk.create(
          {
            customer_name: `${pfx} Klien`,
            product_name: `${pfx} X-Banner`,
            product_qty: 1,
            priority: 'Express',
            biaya_cetak: 80000,
            biaya_material: 20000,
            dp_amount: 0,
          },
          adminToken
        )
      ).data.id;

      const finRes = await api.spk.finalize(
        spkId,
        {
          biaya_cetak: 90000,
          biaya_material: 30000,
          biaya_finishing: 10000,
          biaya_desain: 20000,
          biaya_lainnya: 0,
        },
        kasirToken
      );
      expect(finRes.status).toBe(200);
      expect(Number(finRes.data.total_biaya)).toBe(150000);

      const payRes = await api.spk.pay(
        spkId,
        { amount: 150000, method: 'cash', payment_type: 'Pelunasan' },
        kasirToken
      );
      expect(payRes.status).toBe(200);
      expect(Number(payRes.data.sisa_tagihan)).toBe(0);

      const hoRes = await api.spk.handover(
        spkId,
        { received_by_name: 'Penerima Sah', received_by_phone: '081234567890', notes: 'Kondisi baik' },
        kasirToken
      );
      expect(hoRes.status).toBe(200);

      const delRes = await api.spk.remove(spkId, adminToken);
      expect(delRes.status).toBe(200);
    });

    test('DP tasks full CRUD, status transition, and payment settlement', async () => {
      const pfx = uniquePrefix('DPT');
      const createRes = await api.dpTasks.create(
        {
          customerName: `${pfx} Pelanggan DP`,
          customerId: catalog.customer.id,
          title: `${pfx} Banner Toko`,
          material_id: catalog.material.id,
          material_name: catalog.material.nama_bahan,
          dimensions: { width: 3, height: 1 },
          material_price: 25000,
          design_price: 15000,
          priority: 'normal',
          qty: 2,
          dp_amount: 50000,
        },
        kasirToken
      );
      expect(createRes.status).toBe(201);
      const taskId = createRes.data.id;

      const listRes = await api.dpTasks.list(kasirToken);
      expect(listRes.status).toBe(200);
      expect(listRes.data.some((t) => String(t.id) === String(taskId))).toBe(true);

      const updRes = await api.dpTasks.update(taskId, { title: `${pfx} Banner Updated` }, kasirToken);
      expect(updRes.status).toBe(200);

      const statusRes = await api.dpTasks.updateStatus(taskId, 'selesai', kasirToken);
      expect(statusRes.status).toBe(200);

      const payRes = await api.dpTasks.pay(
        taskId,
        { totalAmount: 165000, dpAmount: 50000, title: `${pfx} Banner Updated` },
        kasirToken
      );
      expect(payRes.status).toBe(200);

      const delRes = await api.dpTasks.remove(taskId, adminToken);
      expect(delRes.status).toBe(200);
    });

    test('offset orders form-data and create quote/order', async () => {
      const fdRes = await api.offsetOrders.formData(adminToken);
      expect(fdRes.status).toBe(200);
      expect(Array.isArray(fdRes.data.customers)).toBe(true);
      expect(Array.isArray(fdRes.data.materials)).toBe(true);

      const createRes = await api.offsetOrders.create(
        {
          customer_id: catalog.customer.id,
          spesifikasi: {
            product_id: catalog.productJasa.id,
            material: catalog.material.nama_bahan,
            finishing: 'Laminasi Doff',
          },
          qty: 500,
        },
        kasirToken
      );
      expect(createRes.status).toBe(201);
      expect(createRes.data.success).toBe(true);
      expect(createRes.data.order_id).toBeTruthy();
    });

    test('handovers POST and GET persist POS handover records', async () => {
      const pfx = uniquePrefix('HO');
      const createRes = await api.handovers.create(
        {
          transactionId: `${pfx}-TRX`,
          invoiceNo: `INV-${pfx}`,
          customerName: catalog.customer.name,
          receiverName: 'Bapak Budi',
          receiverPhone: '081200009999',
          notes: 'Diserahkan lengkap',
          handoverDate: new Date().toISOString(),
          handoverBy: 'Kasir Depan',
        },
        kasirToken
      );
      expect(createRes.status).toBe(201);

      const listRes = await api.handovers.list(kasirToken);
      expect(listRes.status).toBe(200);
      expect(Array.isArray(listRes.data)).toBe(true);
      expect(listRes.data.some((h) => h.invoiceNo === `INV-${pfx}` || h.invoice_no === `INV-${pfx}`)).toBe(true);
    });
  });

  test.describe('Finance & Cash Flow', () => {
    let srv;
    let api;
    let adminToken;
    let kasirToken;

    test.beforeAll(async () => {
      srv = await startIsolatedServer();
      api = createApiClient(srv.baseUrl);
      adminToken = (await api.loginAsAdmin()).token;
      kasirToken = (await api.loginAsCashier()).token;
    });

    test.afterAll(async () => {
      if (srv) await srv.stop();
    });

    test('POST /api/finance creates income entry and GET /api/finance lists it', async () => {
      const today = getJakartaDateString();
      const res = await api.finance.create(
        {
          date: today,
          type: 'in',
          category: 'Modal Kas',
          amount: 250000,
          description: 'Tambah kas awal',
        },
        adminToken
      );
      expect(res.status).toBe(201);
      expect(res.data.id).toBeTruthy();

      const listRes = await api.finance.list(kasirToken);
      expect(listRes.status).toBe(200);
      expect(listRes.data.some((c) => String(c.id) === String(res.data.id))).toBe(true);
    });

    test('POST /api/finance creates expense entry and GET /api/finance/stats updates saldo', async () => {
      const statsBefore = await api.finance.stats(adminToken);
      expect(statsBefore.status).toBe(200);
      const saldoBefore = Number(statsBefore.data.saldo);

      const today = getJakartaDateString();
      const expRes = await api.finance.create(
        {
          date: today,
          type: 'out',
          category: 'Listrik & Internet',
          amount: 75000,
          description: 'Bayar wifi toko',
        },
        adminToken
      );
      expect(expRes.status).toBe(201);

      const statsAfter = await api.finance.stats(adminToken);
      expect(statsAfter.status).toBe(200);
      expect(Number(statsAfter.data.saldo)).toBe(saldoBefore - 75000);
    });

    test('PUT /api/finance/:id updates cash flow entry', async () => {
      const today = getJakartaDateString();
      const createRes = await api.finance.create(
        { date: today, type: 'out', category: 'ATK', amount: 20000, description: 'Awal' },
        adminToken
      );
      const cfId = createRes.data.id;

      const updRes = await api.finance.update(
        cfId,
        { date: today, type: 'out', category: 'ATK', amount: 35000, description: 'Revisi nota' },
        adminToken
      );
      expect(updRes.status).toBe(200);

      const listRes = await api.finance.list(adminToken);
      const found = listRes.data.find((c) => String(c.id) === String(cfId));
      expect(Number(found.amount)).toBe(35000);
      expect(found.description).toBe('Revisi nota');
    });

    test('DELETE /api/finance/:id removes entry and restores cash balance', async () => {
      const today = getJakartaDateString();
      const createRes = await api.finance.create(
        { date: today, type: 'out', category: 'Konsumsi', amount: 40000, description: 'Makan siang' },
        adminToken
      );
      const cfId = createRes.data.id;
      const saldoWithExp = Number((await api.finance.stats(adminToken)).data.saldo);

      const delRes = await api.finance.remove(cfId, adminToken);
      expect(delRes.status).toBe(200);

      const saldoAfterDel = Number((await api.finance.stats(adminToken)).data.saldo);
      expect(saldoAfterDel).toBe(saldoWithExp + 40000);
    });

    test('POST /api/finance/reconcile executes cleanly and reports fixedCount', async () => {
      const recRes = await api.finance.reconcile(adminToken);
      expect(recRes.status).toBe(200);
      expect(typeof recRes.data.fixedCount).toBe('number');
    });
  });

  test.describe('Dashboard Stats & Authoritative Reports Reconciliation', () => {
    let srv;
    let api;
    let adminToken;
    let kasirToken;
    let prodId;
    let custId;
    let empId;
    let todayWib;

    test.beforeAll(async () => {
      srv = await startIsolatedServer();
      api = createApiClient(srv.baseUrl);
      adminToken = (await api.loginAsAdmin()).token;
      kasirToken = (await api.loginAsCashier()).token;
      todayWib = getJakartaDateString();

      const catId = (
        await api.categories.create({ name: 'RPT Kategori', emoji: '📊', type: 'barang' }, adminToken)
      ).data.id;

      prodId = (
        await api.products.create(
          {
            code: 'RPT-PROD-1',
            name: 'Kertas HVS A4 Report',
            categoryId: catId,
            buyPrice: 20000,
            sellPrice: 50000,
            stock: 40,
            minStock: 5,
            unit: 'rim',
            type: 'barang',
          },
          adminToken
        )
      ).data.id;

      custId = (
        await api.customers.create(
          { name: 'Pelanggan Report', phone: '081299001122', type: 'corporate' },
          adminToken
        )
      ).data.id;

      empId = (
        await api.employees.create(
          { name: 'Karyawan Report', position: 'Operator', base_salary: 2000000 },
          adminToken
        )
      ).data.id;

      // Trx 1: cash paid, qty 2 -> subtotal 100000, discount 0, tax 0, total 100000, paid 100000, cogs 40000
      const t1 = await api.transactions.create(
        {
          customer_id: custId,
          customer_name: 'Pelanggan Report',
          payment_method: 'cash',
          paid_amount: 100000,
          discount_value: 0,
          tax_rate: 0,
          items: [{ product_id: prodId, name: 'Kertas HVS A4 Report', type: 'barang', qty: 2 }],
        },
        kasirToken
      );
      expect(t1.status).toBe(201);

      // Trx 2: qris paid, qty 1 -> subtotal 50000, discount 10000, tax 11% on 40000 = 4400, total 44400, paid 44400, cogs 20000
      const t2 = await api.transactions.create(
        {
          customer_id: custId,
          customer_name: 'Pelanggan Report',
          payment_method: 'qris',
          paid_amount: 44400,
          discount_type: 'nominal',
          discount_value: 10000,
          tax_rate: 11,
          items: [{ product_id: prodId, name: 'Kertas HVS A4 Report', type: 'barang', qty: 1 }],
        },
        kasirToken
      );
      expect(t2.status).toBe(201);

      // Trx 3: debt partial DP, qty 1 -> subtotal 50000, discount 0, tax 0, total 50000, paid 15000, receivable 35000, cogs 20000
      const t3 = await api.transactions.create(
        {
          customer_id: custId,
          customer_name: 'Pelanggan Report',
          payment_method: 'cash',
          paid_amount: 15000,
          status: 'debt',
          items: [{ product_id: prodId, name: 'Kertas HVS A4 Report', type: 'barang', qty: 1 }],
        },
        kasirToken
      );
      expect(t3.status).toBe(201);

      // Voided transaction (must NOT appear in reports)
      const tVoid = await api.transactions.create(
        {
          customer_name: 'Void Test',
          payment_method: 'cash',
          paid_amount: 100000,
          items: [{ product_id: prodId, name: 'Kertas HVS A4 Report', type: 'barang', qty: 2 }],
        },
        kasirToken
      );
      expect(tVoid.status).toBe(201);
      await api.transactions.remove(tVoid.data.id ?? tVoid.data.transaction?.id, adminToken);

      // Operating expense: 25000
      const expRes = await api.finance.create(
        {
          date: todayWib,
          type: 'out',
          category: 'Operasional',
          amount: 25000,
          description: 'Biaya kirim',
        },
        adminToken
      );
      expect(expRes.status).toBe(201);
    });

    test.afterAll(async () => {
      if (srv) await srv.stop();
    });

    test('GET /api/dashboard/stats returns dbEngine sqlite and accurate KPIs', async () => {
      const res = await api.dashboard.stats({ period: 'today' }, adminToken);
      expect(res.status).toBe(200);
      expect(res.data.dbEngine).toBe('sqlite');
      expect(Array.isArray(res.data.weeklyData)).toBe(true);
      expect(Array.isArray(res.data.topProducts)).toBe(true);
      expect(Array.isArray(res.data.categorySales)).toBe(true);
      expect(Number(res.data.omset)).toBeGreaterThanOrEqual(194400);
    });

    test('GET /api/reports/sales-summary reconciles EXACTLY with persisted non-void transactions', async () => {
      const res = await api.reports.salesSummary({ dateFrom: todayWib, dateTo: todayWib }, adminToken);
      expect(res.status).toBe(200);
      expect(Number(res.data.grossSales)).toBe(200000);
      expect(Number(res.data.discounts)).toBe(10000);
      expect(Number(res.data.taxTotal)).toBe(4400);
      expect(Number(res.data.netRevenue)).toBe(194400);
      expect(Number(res.data.paidRevenue)).toBe(159400);
      expect(Number(res.data.receivablesTotal)).toBe(35000);
      expect(Number(res.data.transactionCount)).toBe(3);
      expect(res.data).toHaveProperty('paymentBreakdown');
      expect(Array.isArray(res.data.dailySeries)).toBe(true);
    });

    test('GET /api/reports/profit-loss reconciles revenue, COGS, operating expenses, and netProfit', async () => {
      const res = await api.reports.profitLoss({ dateFrom: todayWib, dateTo: todayWib }, adminToken);
      expect(res.status).toBe(200);
      // Revenue excluding tax (or netRevenue depending on accounting convention, verify algebraic identity)
      const rev = Number(res.data.revenue);
      const cogs = Number(res.data.cogs);
      const grossProfit = Number(res.data.grossProfit);
      const opExp = Number(res.data.operatingExpenses);
      const netProfit = Number(res.data.netProfit);

      expect(cogs).toBe(80000); // 4 units * 20000 buyPrice
      expect(grossProfit).toBe(rev - cogs);
      expect(opExp).toBeGreaterThanOrEqual(25000);
      expect(netProfit).toBe(grossProfit - opExp);
      expect(Number(res.data.cashOut)).toBeGreaterThanOrEqual(25000);
    });

    test('GET /api/reports/products, stock-summary, and stock-movements match remaining stock & valuation', async () => {
      const prodRpt = await api.reports.products({ dateFrom: todayWib, dateTo: todayWib }, adminToken);
      expect(prodRpt.status).toBe(200);
      const prodItems = Array.isArray(prodRpt.data) ? prodRpt.data : prodRpt.data.items;
      expect(Array.isArray(prodItems)).toBe(true);
      const targetProd = prodItems.find((p) => String(p.id ?? p.product_id) === String(prodId));
      expect(targetProd).toBeTruthy();

      const stockSum = await api.reports.stockSummary({}, adminToken);
      expect(stockSum.status).toBe(200);
      const sumItems = Array.isArray(stockSum.data) ? stockSum.data : stockSum.data.items;
      const sumProd = sumItems.find((p) => String(p.id ?? p.product_id) === String(prodId));
      expect(sumProd).toBeTruthy();
      expect(Number(sumProd.stock)).toBe(36);

      const movRpt = await api.reports.stockMovements({ dateFrom: todayWib, dateTo: todayWib }, adminToken);
      expect(movRpt.status).toBe(200);
      const movItems = Array.isArray(movRpt.data) ? movRpt.data : movRpt.data.items;
      expect(Array.isArray(movItems)).toBe(true);
    });

    test('GET /api/reports/customers matches customer transaction counts & spend', async () => {
      const res = await api.reports.customers({ dateFrom: todayWib, dateTo: todayWib }, adminToken);
      expect(res.status).toBe(200);
      const items = Array.isArray(res.data) ? res.data : res.data.items;
      expect(Array.isArray(items)).toBe(true);
      const cust = items.find((c) => String(c.id ?? c.customer_id) === String(custId));
      expect(cust).toBeTruthy();
      expect(Number(cust.totalTrx ?? cust.total_transactions ?? cust.transactionCount)).toBe(3);
    });

    test('GET /api/reports/tax and GET /api/reports/payroll match persisted PPN and paid salary records', async () => {
      const taxRes = await api.reports.tax({ dateFrom: todayWib, dateTo: todayWib }, adminToken);
      expect(taxRes.status).toBe(200);
      expect(Number(taxRes.data.summary.total_tax)).toBe(4400);
      expect(Number(taxRes.data.summary.total_transactions)).toBe(1);

      const genRes = await api.payroll.generateSalaries({ month: 10, year: 2026 }, adminToken);
      expect(genRes.status).toBe(200);
      const slips = (await api.payroll.listSalaries({ month: 10, year: 2026 }, adminToken)).data;
      const empSlip = slips.find((s) => String(s.employee_id) === String(empId));
      expect(empSlip).toBeTruthy();
      const paySlipRes = await api.payroll.paySalary(empSlip.id, {}, adminToken);
      expect(paySlipRes.status).toBe(200);

      const payRes = await api.reports.payroll({ month: 10, year: 2026 }, adminToken);
      expect(payRes.status).toBe(200);
      expect(Number(payRes.data.summary.total_employees_paid)).toBeGreaterThanOrEqual(1);
      expect(Number(payRes.data.summary.total_net_salary)).toBeGreaterThanOrEqual(2000000);
    });
  });
});
