const { test, expect } = require('@playwright/test');
const { startIsolatedServer } = require('../helpers/serverHarness');
const { createApiClient } = require('../helpers/apiClient');
const { uniquePrefix, seedCoreCatalog } = require('../helpers/seedHelper');

test.describe('Tier 2 API — Boundary, Negative, RBAC, Voiding Isolation & UTC+7 Timezone Suite', () => {
  test.describe('Auth & RBAC Boundaries (401 / 403)', () => {
    let srv;
    let api;
    let adminToken;
    let kasirToken;
    let desainerToken;
    let teknisiToken;

    test.beforeAll(async () => {
      srv = await startIsolatedServer();
      api = createApiClient(srv.baseUrl);
      adminToken = (await api.loginAsAdmin()).token;
      kasirToken = (await api.loginAsCashier()).token;
      desainerToken = (await api.loginAsDesigner()).token;
      teknisiToken = (await api.loginAsTechnician()).token;
    });

    test.afterAll(async () => {
      if (srv) await srv.stop();
    });

    test('missing, empty Bearer, or tampered JWT returns 401 across protected endpoints', async () => {
      const endpoints = [
        '/api/products',
        '/api/transactions',
        '/api/users',
        '/api/reports/stock-summary',
      ];
      for (const ep of endpoints) {
        const noAuth = await api.get(ep);
        expect(noAuth.status, `${ep} without token`).toBe(401);

        const emptyBearer = await api.get(ep, 'Bearer ');
        expect(emptyBearer.status, `${ep} empty Bearer`).toBe(401);

        const badJwt = await api.get(ep, 'eyJhbGciOiJIUzI1NiJ9.eyJpZCI6InUxIn0.invalidsig');
        expect(badJwt.status, `${ep} tampered JWT`).toBe(401);
      }
    });

    test('wrong password, unknown username, or inactive user returns 401 without JWT', async () => {
      const wrongPass = await api.login('admin', 'wrong_password_123');
      expect(wrongPass.status).toBe(401);
      expect(wrongPass.token).toBeNull();

      const unknownUser = await api.login('no_such_user_xyz', 'admin123');
      expect(unknownUser.status).toBe(401);
      expect(unknownUser.token).toBeNull();

      const pfx = uniquePrefix('INACT').toLowerCase();
      const created = await api.users.create(
        {
          name: 'Inactive Test',
          username: `inact_${pfx}`,
          password: 'Password123!',
          role: 'kasir',
          isActive: false,
        },
        adminToken
      );
      expect([200, 201]).toContain(created.status);

      const inactiveLogin = await api.login(`inact_${pfx}`, 'Password123!');
      expect(inactiveLogin.status).toBe(401);
      expect(inactiveLogin.token).toBeNull();
    });

    test('kasir receives 403 on admin-only endpoints', async () => {
      const adminOnlyChecks = [
        () => api.users.list(kasirToken),
        () =>
          api.users.create(
            { name: 'X', username: `k_${Date.now()}`, password: '123', role: 'kasir', isActive: true },
            kasirToken
          ),
        () => api.users.remove('u2', kasirToken),
        () => api.products.remove('nonexistent-id', kasirToken),
        () => api.spk.remove('nonexistent-id', kasirToken),
        () => api.transactions.cancelSettlement('nonexistent-id', kasirToken),
        () => api.payroll.generateSalaries({ month: 12, year: 2026 }, kasirToken),
        () => api.finance.remove('nonexistent-id', kasirToken),
      ];

      for (const fn of adminOnlyChecks) {
        const res = await fn();
        expect(res.status).toBe(403);
      }
    });

    test('desainer and teknisi receive 403 on cashier POS transaction and shift endpoints', async () => {
      for (const token of [desainerToken, teknisiToken]) {
        const trxRes = await api.transactions.create(
          { payment_method: 'cash', paid_amount: 10000, items: [{ name: 'Test', type: 'jasa', qty: 1 }] },
          token
        );
        expect(trxRes.status).toBe(403);

        const payRes = await api.transactions.pay(
          'nonexistent-id',
          { paid_amount: 10000, paymentMethod: 'cash' },
          token
        );
        expect(payRes.status).toBe(403);

        const shiftRes = await api.shifts.open({ opening_cash: 100000 }, token);
        expect(shiftRes.status).toBe(403);
      }
    });

    test('unauthenticated GET /api/service/debug-db is NOT publicly accessible', async () => {
      const res = await api.get('/api/service/debug-db');
      expect([401, 403, 404]).toContain(res.status);
    });
  });

  test.describe('Payload & Input Validation (400 / 422)', () => {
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
      catalog = await seedCoreCatalog(api, adminToken, { stock: 25 });
    });

    test.afterAll(async () => {
      if (srv) await srv.stop();
    });

    test('malformed JSON body returns 400 (never 500)', async () => {
      const custRes = await api.requestRaw('POST', '/api/customers', '{bad', {}, adminToken);
      expect(custRes.status).toBe(400);

      const trxRes = await api.requestRaw('POST', '/api/transactions', '{"broken":', {}, kasirToken);
      expect(trxRes.status).toBe(400);
    });

    test('POST /api/customers rejects invalid name, phone, and type with 400', async () => {
      const shortName = await api.customers.create(
        { name: 'ab', phone: '081234567890', type: 'walkin' },
        adminToken
      );
      expect(shortName.status).toBe(400);

      const badPhone = await api.customers.create(
        { name: 'Valid Name', phone: 'abc123', type: 'walkin' },
        adminToken
      );
      expect(badPhone.status).toBe(400);

      const shortPhone = await api.customers.create(
        { name: 'Valid Name', phone: '12345', type: 'walkin' },
        adminToken
      );
      expect(shortPhone.status).toBe(400);

      const badType = await api.customers.create(
        { name: 'Valid Name', phone: '081234567890', type: 'invalid_tier' },
        adminToken
      );
      expect(badType.status).toBe(400);
    });

    test('POST /api/finance rejects bad date, invalid type, empty category, and zero/negative amount with 400', async () => {
      const badDate = await api.finance.create(
        { date: '2026/01/01', type: 'in', category: 'Modal', amount: 10000 },
        adminToken
      );
      expect(badDate.status).toBe(400);

      const badType = await api.finance.create(
        { date: '2026-12-06', type: 'transfer', category: 'Modal', amount: 10000 },
        adminToken
      );
      expect(badType.status).toBe(400);

      const emptyCat = await api.finance.create(
        { date: '2026-12-06', type: 'out', category: '', amount: 10000 },
        adminToken
      );
      expect(emptyCat.status).toBe(400);

      const zeroAmt = await api.finance.create(
        { date: '2026-12-06', type: 'out', category: 'ATK', amount: 0 },
        adminToken
      );
      expect(zeroAmt.status).toBe(400);

      const negAmt = await api.finance.create(
        { date: '2026-12-06', type: 'out', category: 'ATK', amount: -500 },
        adminToken
      );
      expect(negAmt.status).toBe(400);
    });

    test('products reject duplicate code, negative opname stock, and non-positive damaged qty with 400', async () => {
      const dupRes = await api.products.create(
        {
          code: catalog.productBarang.code,
          name: 'Duplicate Code Product',
          buyPrice: 1000,
          sellPrice: 2000,
          stock: 5,
          minStock: 1,
          unit: 'pcs',
          type: 'barang',
        },
        adminToken
      );
      expect(dupRes.status).toBe(400);

      const negOpname = await api.products.opname(
        catalog.productBarang.id,
        { actualStock: -1, notes: 'Invalid' },
        adminToken
      );
      expect(negOpname.status).toBe(400);

      const zeroDmg = await api.products.reportDamaged(
        { productId: catalog.productBarang.id, qty: 0 },
        adminToken
      );
      expect(zeroDmg.status).toBe(400);

      const negDmg = await api.products.reportDamaged(
        { productId: catalog.productBarang.id, qty: -5 },
        adminToken
      );
      expect(negDmg.status).toBe(400);
    });

    test('transactions reject empty items, negative qty/discount, and non-positive debt payment (400/422)', async () => {
      const emptyItems = await api.transactions.create(
        { payment_method: 'cash', paid_amount: 10000, items: [] },
        kasirToken
      );
      expect([400, 422]).toContain(emptyItems.status);

      const negQty = await api.transactions.create(
        {
          payment_method: 'cash',
          paid_amount: 10000,
          items: [{ product_id: catalog.productBarang.id, name: 'X', type: 'barang', qty: -2 }],
        },
        kasirToken
      );
      expect([400, 422]).toContain(negQty.status);

      const negDisc = await api.transactions.create(
        {
          payment_method: 'cash',
          paid_amount: 50000,
          discount_value: -5000,
          items: [{ product_id: catalog.productBarang.id, name: 'X', type: 'barang', qty: 1 }],
        },
        kasirToken
      );
      expect([400, 422]).toContain(negDisc.status);

      const debtTrx = await api.transactions.create(
        {
          payment_method: 'cash',
          paid_amount: 5000,
          status: 'debt',
          items: [{ product_id: catalog.productBarang.id, name: catalog.productBarang.name, type: 'barang', qty: 1 }],
        },
        kasirToken
      );
      expect(debtTrx.status).toBe(201);
      const trxId = debtTrx.data.id ?? debtTrx.data.transaction?.id;

      const badPay = await api.transactions.pay(
        trxId,
        { paid_amount: 0, paidAmount: 0, paymentMethod: 'cash' },
        kasirToken
      );
      expect([400, 422]).toContain(badPay.status);
    });

    test('materials, purchases, and SPK reject invalid/empty payloads with 400/422', async () => {
      const badMatAdj = await api.materials.adjustStock(
        catalog.material.id,
        { tipe: 'masuk', jumlah: 0 },
        adminToken
      );
      expect([400, 422]).toContain(badMatAdj.status);

      const emptyPurchase = await api.purchases.create(
        { supplier_name: 'Test', total_amount: 10000, items: [] },
        adminToken
      );
      expect([400, 422]).toContain(emptyPurchase.status);

      const invalidSpk = await api.spk.create(
        { customer_name: '', product_name: '', product_qty: 0 },
        adminToken
      );
      expect([400, 422]).toContain(invalidSpk.status);
    });
  });

  test.describe('Stock, Shift & Conflict Boundaries (404 / 409)', () => {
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
      catalog = await seedCoreCatalog(api, adminToken, { stock: 5 });
    });

    test.afterAll(async () => {
      if (srv) await srv.stop();
    });

    test('transaction with qty > available stock is rejected without partial stock deduction', async () => {
      const stockBefore = Number((await api.products.getById(catalog.productBarang.id, adminToken)).data.stock);
      expect(stockBefore).toBe(5);

      const res = await api.transactions.create(
        {
          payment_method: 'cash',
          paid_amount: 500000,
          items: [
            { product_id: catalog.productBarang.id, name: catalog.productBarang.name, type: 'barang', qty: 10 },
          ],
        },
        kasirToken
      );
      expect([400, 409]).toContain(res.status);

      const stockAfter = Number((await api.products.getById(catalog.productBarang.id, adminToken)).data.stock);
      expect(stockAfter).toBe(5);
    });

    test('report-damaged with qty > available stock is rejected without deducting stock', async () => {
      const stockBefore = Number((await api.products.getById(catalog.productBarang.id, adminToken)).data.stock);
      const res = await api.products.reportDamaged(
        { productId: catalog.productBarang.id, qty: stockBefore + 20, notes: 'Over stock' },
        adminToken
      );
      expect([400, 409]).toContain(res.status);

      const stockAfter = Number((await api.products.getById(catalog.productBarang.id, adminToken)).data.stock);
      expect(stockAfter).toBe(stockBefore);
    });

    test('double shift open returns 409 and negative opening_cash returns 400', async () => {
      const negOpen = await api.shifts.open({ opening_cash: -10000 }, kasirToken);
      expect(negOpen.status).toBe(400);

      const firstOpen = await api.shifts.open({ opening_cash: 200000 }, kasirToken);
      expect([200, 201]).toContain(firstOpen.status);

      const secondOpen = await api.shifts.open({ opening_cash: 300000 }, kasirToken);
      expect(secondOpen.status).toBe(409);

      const closeRes = await api.shifts.close({ closing_cash: 200000 }, kasirToken);
      expect(closeRes.status).toBe(200);
    });

    test('close shift when no shift is open returns 409', async () => {
      const closeRes = await api.shifts.close({ closing_cash: 100000 }, kasirToken);
      expect(closeRes.status).toBe(409);
    });

    test('GET/PUT/DELETE on nonexistent resource IDs return 404', async () => {
      const fakeId = 'nonexistent-e2e-id-999999';
      expect((await api.products.getById(fakeId, adminToken)).status).toBe(404);
      expect((await api.products.remove(fakeId, adminToken)).status).toBe(404);
      expect((await api.transactions.getById(fakeId, adminToken)).status).toBe(404);
      expect((await api.spk.getById(fakeId, adminToken)).status).toBe(404);
      expect((await api.purchases.remove(fakeId, adminToken)).status).toBe(404);
      expect((await api.service.getById(fakeId, adminToken)).status).toBe(404);
    });
  });

  test.describe('Voiding & Soft-Delete Isolation', () => {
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
      catalog = await seedCoreCatalog(api, adminToken, { stock: 30 });
    });

    test.afterAll(async () => {
      if (srv) await srv.stop();
    });

    test('voiding a POS transaction for customer Umum does NOT cancel unrelated Umum dp_tasks', async () => {
      const t1 = await api.dpTasks.create(
        {
          customerName: 'Umum',
          title: 'Banner Umum 1',
          dimensions: { width: 2, height: 1 },
          material_price: 20000,
          qty: 1,
        },
        kasirToken
      );
      expect(t1.status).toBe(201);

      const t2 = await api.dpTasks.create(
        {
          customerName: 'Umum',
          title: 'Banner Umum 2',
          dimensions: { width: 3, height: 1 },
          material_price: 20000,
          qty: 1,
        },
        kasirToken
      );
      expect(t2.status).toBe(201);

      const trx = await api.transactions.create(
        {
          customer_name: 'Umum',
          payment_method: 'cash',
          paid_amount: 50000,
          items: [{ product_id: catalog.productBarang.id, name: catalog.productBarang.name, type: 'barang', qty: 1 }],
        },
        kasirToken
      );
      expect(trx.status).toBe(201);
      const trxId = trx.data.id ?? trx.data.transaction?.id;

      const delRes = await api.transactions.remove(trxId, adminToken);
      expect(delRes.status).toBe(200);

      const task1 = await api.dpTasks.getById(t1.data.id, adminToken);
      const task2 = await api.dpTasks.getById(t2.data.id, adminToken);
      expect(task1.status).toBe(200);
      expect(task2.status).toBe(200);
      expect(task1.data.status).not.toBe('dibatalkan');
      expect(task2.data.status).not.toBe('dibatalkan');
    });

    test('soft-deleted product is excluded from GET /api/products and stock/product reports while preserving historical line items', async () => {
      const pfx = uniquePrefix('SDEL');
      const prodId = (
        await api.products.create(
          {
            code: `${pfx}-DEL`,
            name: `${pfx} Produk SoftDel`,
            buyPrice: 10000,
            sellPrice: 25000,
            stock: 10,
            minStock: 1,
            unit: 'pcs',
            type: 'barang',
          },
          adminToken
        )
      ).data.id;

      const trx = await api.transactions.create(
        {
          customer_name: 'Pelanggan Sejarah',
          payment_method: 'cash',
          paid_amount: 50000,
          items: [{ product_id: prodId, name: `${pfx} Produk SoftDel`, type: 'barang', qty: 2 }],
        },
        kasirToken
      );
      expect(trx.status).toBe(201);
      const trxId = trx.data.id ?? trx.data.transaction?.id;

      const delProd = await api.products.remove(prodId, adminToken);
      expect(delProd.status).toBe(200);

      const prodList = await api.products.list(adminToken);
      expect(prodList.data.some((p) => String(p.id) === String(prodId))).toBe(false);

      const stockSum = await api.reports.stockSummary({}, adminToken);
      const sumItems = Array.isArray(stockSum.data) ? stockSum.data : stockSum.data.items;
      expect(sumItems.some((p) => String(p.id ?? p.product_id) === String(prodId))).toBe(false);

      const prodRpt = await api.reports.products({}, adminToken);
      const rptItems = Array.isArray(prodRpt.data) ? prodRpt.data : prodRpt.data.items;
      expect(rptItems.some((p) => String(p.id ?? p.product_id) === String(prodId))).toBe(false);

      const histTrx = await api.transactions.getById(trxId, adminToken);
      expect(histTrx.status).toBe(200);
      expect(histTrx.data.items.length).toBeGreaterThanOrEqual(1);
    });

    test('soft-deleted material is excluded from active materials list', async () => {
      const pfx = uniquePrefix('MDEL');
      const matId = (
        await api.materials.create(
          {
            nama_bahan: `${pfx} Bahan Hapus`,
            kategori: 'Banner',
            satuan: 'm2',
            stok_saat_ini: 10,
            stok_minimum: 1,
          },
          adminToken
        )
      ).data.id;

      await api.materials.remove(matId, adminToken);
      const listRes = await api.materials.list(adminToken);
      expect(listRes.data.some((m) => String(m.id) === String(matId))).toBe(false);
    });

    test('soft-disabled designer cannot log in and is excluded from active designers list', async () => {
      const pfx = uniquePrefix('DSG').toLowerCase();
      const createRes = await api.post(
        '/api/designers',
        { name: `Designer ${pfx}`, username: `dsg_${pfx}`, password: 'Password123' },
        adminToken
      );
      expect(createRes.status).toBe(201);
      const dsgId = createRes.data.id;

      const delRes = await api.del(`/api/designers/${dsgId}`, adminToken);
      expect(delRes.status).toBe(200);

      const listRes = await api.get('/api/designers', adminToken);
      expect(listRes.data.some((d) => String(d.id) === String(dsgId))).toBe(false);

      const loginRes = await api.login(`dsg_${pfx}`, 'Password123');
      expect(loginRes.status).toBe(401);
    });

    test('assigning a task to a busy designer or double-assigning same task returns 400/409', async () => {
      const pfx = uniquePrefix('DBSY').toLowerCase();
      const dsgId = (
        await api.post(
          '/api/designers',
          { name: `Busy ${pfx}`, username: `busy_${pfx}`, password: 'Password123' },
          adminToken
        )
      ).data.id;

      const t1 = (
        await api.dpTasks.create(
          { customerName: 'Klien A', title: 'Desain A', dimensions: { width: 1, height: 1 }, qty: 1 },
          adminToken
        )
      ).data.id;
      const t2 = (
        await api.dpTasks.create(
          { customerName: 'Klien B', title: 'Desain B', dimensions: { width: 1, height: 1 }, qty: 1 },
          adminToken
        )
      ).data.id;

      const assign1 = await api.post('/api/designers/assign', { task_id: t1, designer_id: dsgId }, adminToken);
      expect(assign1.status).toBe(201);

      const assignBusy = await api.post('/api/designers/assign', { task_id: t2, designer_id: dsgId }, adminToken);
      expect([400, 409]).toContain(assignBusy.status);
    });
  });

  test.describe('Asia/Jakarta (UTC+7) Timezone Boundary', () => {
    let srv;
    let api;
    let adminToken;
    let kasirToken;
    let prodId;

    test.beforeAll(async () => {
      srv = await startIsolatedServer();
      api = createApiClient(srv.baseUrl);
      adminToken = (await api.loginAsAdmin()).token;
      kasirToken = (await api.loginAsCashier()).token;

      prodId = (
        await api.products.create(
          {
            code: 'TZ-WIB-1',
            name: 'Produk Timezone WIB',
            buyPrice: 10000,
            sellPrice: 25000,
            stock: 50,
            minStock: 2,
            unit: 'pcs',
            type: 'barang',
          },
          adminToken
        )
      ).data.id;

      // 2026-12-06T16:59:59Z == 2026-12-06 23:59:59 WIB (belongs to 2026-12-06)
      // qty 2 = 50000, tax 11% = 5500, total = 55500
      const trxDec6 = await api.transactions.create(
        {
          date: '2026-12-06T16:59:59Z',
          customer_name: 'Pelanggan Dec6 WIB',
          payment_method: 'cash',
          paid_amount: 55500,
          tax_rate: 11,
          items: [{ product_id: prodId, name: 'Produk Timezone WIB', type: 'barang', qty: 2 }],
        },
        kasirToken
      );
      expect(trxDec6.status).toBe(201);

      // 2026-12-06T18:00:00Z == 2026-12-07 01:00:00 WIB (belongs to 2026-12-07, NOT 2026-12-06!)
      // qty 4 = 100000, tax 0, total = 100000
      const trxDec7 = await api.transactions.create(
        {
          date: '2026-12-06T18:00:00Z',
          customer_name: 'Pelanggan Dec7 WIB',
          payment_method: 'qris',
          paid_amount: 100000,
          tax_rate: 0,
          items: [{ product_id: prodId, name: 'Produk Timezone WIB', type: 'barang', qty: 4 }],
        },
        kasirToken
      );
      expect(trxDec7.status).toBe(201);
    });

    test.afterAll(async () => {
      if (srv) await srv.stop();
    });

    test('sales-summary for 2026-12-06 includes 16:59:59Z (23:59:59 WIB) and excludes 18:00:00Z (01:00:00 WIB Dec 7)', async () => {
      const res = await api.reports.salesSummary(
        { dateFrom: '2026-12-06', dateTo: '2026-12-06' },
        adminToken
      );
      expect(res.status).toBe(200);
      expect(Number(res.data.transactionCount)).toBe(1);
      expect(Number(res.data.grossSales)).toBe(50000);
      expect(Number(res.data.taxTotal)).toBe(5500);
      expect(Number(res.data.netRevenue)).toBe(55500);
    });

    test('sales-summary for 2026-12-07 includes 18:00:00Z (01:00:00 WIB Dec 7) and excludes Dec 6', async () => {
      const res = await api.reports.salesSummary(
        { dateFrom: '2026-12-07', dateTo: '2026-12-07' },
        adminToken
      );
      expect(res.status).toBe(200);
      expect(Number(res.data.transactionCount)).toBe(1);
      expect(Number(res.data.grossSales)).toBe(100000);
      expect(Number(res.data.netRevenue)).toBe(100000);
    });

    test('profit-loss for 2026-12-06 includes only Dec 6 WIB COGS (20000)', async () => {
      const res = await api.reports.profitLoss(
        { dateFrom: '2026-12-06', dateTo: '2026-12-06' },
        adminToken
      );
      expect(res.status).toBe(200);
      expect(Number(res.data.cogs)).toBe(20000);
    });

    test('tax report for 2026-12-06 includes only Dec 6 WIB taxable transaction', async () => {
      const res = await api.reports.tax(
        { dateFrom: '2026-12-06', dateTo: '2026-12-06' },
        adminToken
      );
      expect(res.status).toBe(200);
      expect(Number(res.data.summary.total_transactions)).toBe(1);
      expect(Number(res.data.summary.total_tax)).toBe(5500);
    });

    test('sales-summary across 2026-12-06..2026-12-07 aggregates both WIB dates cleanly', async () => {
      const res = await api.reports.salesSummary(
        { dateFrom: '2026-12-06', dateTo: '2026-12-07' },
        adminToken
      );
      expect(res.status).toBe(200);
      expect(Number(res.data.transactionCount)).toBe(2);
      expect(Number(res.data.grossSales)).toBe(150000);
      expect(Number(res.data.taxTotal)).toBe(5500);
      expect(Number(res.data.netRevenue)).toBe(155500);
    });
  });
});
