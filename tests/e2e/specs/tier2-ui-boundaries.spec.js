const { test, expect } = require('@playwright/test');
const { startIsolatedServer } = require('../helpers/serverHarness');
const { createApiClient } = require('../helpers/apiClient');
const { seedCoreCatalog, uniquePrefix } = require('../helpers/seedHelper');
const {
  attachErrorCollectors,
  loginViaUi,
  loginWithSession,
  navigateToRoute,
  confirmActiveDialog,
  fillField,
  selectField,
} = require('../helpers/uiHelpers');

let server;
let api;
let adminToken;
let seeded;

test.describe('Tier 2 UI — Negative, Boundary, RBAC, Integrity Lock & XSS Guards', () => {
  test.beforeAll(async () => {
    server = await startIsolatedServer();
    api = createApiClient(server.baseUrl);
    const admin = await api.loginAsAdmin();
    expect(admin.status).toBe(200);
    adminToken = admin.token;
    seeded = await seedCoreCatalog(api, adminToken, { stock: 10 });
  });

  test.afterAll(async () => {
    if (server) {
      await server.stop();
    }
  });

  test('Auth boundary: empty login submit shows validation alert without network POST', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    let loginRequests = 0;
    page.on('request', (req) => {
      if (req.url().includes('/api/auth/login') && req.method() === 'POST') {
        loginRequests += 1;
      }
    });

    try {
      await navigateToRoute(page, server.baseUrl, 'login');
      await page.getByRole('button', { name: /masuk sistem/i }).click();

      const alert = page.getByRole('alert');
      await expect(alert).toBeVisible();
      await expect(alert).toContainText(/username dan kata sandi harus diisi/i);
      expect(loginRequests).toBe(0);
      await expect(page).toHaveURL(/#\/login/);

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('Auth boundary: invalid credentials show error alert and remain on #/login', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await loginViaUi(page, server.baseUrl, 'admin', 'wrong-password-999', { expectSuccess: false });

      const alert = page.getByRole('alert');
      await expect(alert).toBeVisible();
      await expect(alert).toContainText(/username atau kata sandi salah/i);
      await expect(page).toHaveURL(/#\/login/);
      const session = await page.evaluate(() => window.localStorage.getItem('pos_session'));
      expect(session).toBeNull();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('Auth boundary: SuperAdmin invalid/empty login stays on #/superadmin-login', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await navigateToRoute(page, server.baseUrl, 'superadmin-login');
      await page.locator('#sa-username').fill('invalid_sa');
      await page.locator('#sa-password').fill('wrong_key');
      await page.getByRole('button', { name: /masuk dashboard/i }).click();

      await expect(page).toHaveURL(/#\/superadmin-login/);
      await expect(page.getByRole('heading', { name: /platform control/i })).toHaveCount(0);

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('Session expiry boundary: tampered JWT in pos_session triggers 401 redirect to #/login', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await page.addInitScript(() => {
        window.localStorage.setItem(
          'pos_session',
          JSON.stringify({
            id: 'u1',
            username: 'admin',
            role: 'admin',
            token: 'eyJhbGciOiJIUzI1NiJ9.eyJpZCI6InUxIn0.invalid_sig',
            sessionStartTime: Date.now(),
          })
        );
      });

      await page.goto(`${server.baseUrl}/#/inventory`, { waitUntil: 'domcontentloaded' });
      await expect(page).toHaveURL(/#\/login/, { timeout: 15_000 });
      await expect
        .poll(async () => page.evaluate(() => window.localStorage.getItem('pos_session')))
        .toBeNull();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('RBAC route & settings boundary: non-admin roles cannot access admin settings tabs or leak finance without crash', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginWithSession(page, server.baseUrl, api, 'desainer', 'desainer123', 'dashboard');
      await expect(page).toHaveURL(/#\/dashboard-desainer/);

      await navigateToRoute(page, server.baseUrl, 'settings');
      await expect(page.getByText(/profil saya|profil & keamanan/i).first()).toBeVisible();
      await expect(page.getByText(/lisensi & keamanan/i)).toHaveCount(0);
      await expect(page.getByText(/audit log sistem/i)).toHaveCount(0);

      await loginWithSession(page, server.baseUrl, api, 'kasir', 'kasir123', 'finance');
      await expect(page.getByRole('heading', { name: /terjadi kendala memuat halaman/i })).toHaveCount(0);
      const stillLoggedIn = await page.evaluate(() => Boolean(window.localStorage.getItem('pos_session')));
      expect(stillLoggedIn).toBe(true);

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('POS boundary: empty cart disables checkout & Tunai underpayment keeps Proses Selesai disabled', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginWithSession(page, server.baseUrl, api, 'kasir', 'kasir123', 'pos');

      const checkoutBtn = page.getByRole('button', { name: /validasi \(f12\)/i });
      await expect(checkoutBtn).toBeDisabled();

      const searchInput = page.locator('#pos-data-masukan');
      await searchInput.fill(seeded.productBarang.code);
      await searchInput.press('Enter');
      await expect(page.getByText(seeded.productBarang.name.toUpperCase()).first()).toBeVisible();

      await page.keyboard.press('F12');
      const payDialog = page.getByRole('dialog').last();
      await expect(payDialog.getByText(/PROSES PEMBAYARAN KASIR/i)).toBeVisible();

      await payDialog.getByRole('button', { name: /reset \/ kosongkan/i }).click();
      await fillField(payDialog, { label: /uang diterima/i }, '1000');

      await expect(payDialog.getByText(/uang masih kurang/i)).toBeVisible();
      await expect(payDialog.getByRole('button', { name: /proses selesai/i })).toBeDisabled();

      await page.keyboard.press('Escape');
      await expect(payDialog).toBeHidden();

      await page.keyboard.press('Escape');
      const cancelDialog = page.getByRole('dialog').last();
      await expect(cancelDialog.getByText(/batal transaksi\?/i)).toBeVisible();
      await cancelDialog.getByRole('button', { name: /ya, batalkan/i }).click();
      await expect(checkoutBtn).toBeDisabled();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('POS boundary: requesting quantity exceeding available stock is clamped or rejected cleanly', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      const lowProdRes = await api.products.create(
        {
          code: `${seeded.prefix}-LOW`,
          name: `${seeded.prefix} Item Terbatas`,
          categoryId: seeded.category.id,
          buyPrice: 1000,
          sellPrice: 2000,
          stock: 2,
          minStock: 1,
          unit: 'pcs',
          type: 'barang',
        },
        adminToken
      );
      expect([200, 201]).toContain(lowProdRes.status);

      await loginWithSession(page, server.baseUrl, api, 'kasir', 'kasir123', 'pos');
      const searchInput = page.locator('#pos-data-masukan');
      await searchInput.fill(`5*${seeded.prefix}-LOW`);
      await searchInput.press('Enter');

      const qtyInputs = page.locator('input[type="number"]');
      if ((await qtyInputs.count()) > 0) {
        const val = Number(await qtyInputs.first().inputValue());
        expect(val).toBeLessThanOrEqual(2);
      }

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('Customer Zod validation boundary (#/customers): short name and invalid phone disable Simpan Data', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginWithSession(page, server.baseUrl, api, 'admin', 'admin123', 'customers');

      await page.getByRole('button', { name: /tambah pelanggan/i }).click();
      const dialog = page.getByRole('dialog').last();

      await fillField(dialog, { placeholder: /masukkan nama pelanggan/i }, 'AB');
      await fillField(dialog, { label: /no\. whatsapp/i, placeholder: /08/i }, 'abc');

      await expect(dialog.getByText(/nama pelanggan minimal 3 karakter/i)).toBeVisible();
      await expect(dialog.getByText(/nomor telepon/i)).toBeVisible();
      await expect(dialog.getByRole('button', { name: /simpan data/i })).toBeDisabled();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('Paid transaction delete lock (#/kasir-payment): refuses deleting LUNAS transaction', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      const trxRes = await api.transactions.create(
        {
          customerName: seeded.customer.name,
          items: [
            {
              productId: seeded.productJasa.id,
              name: seeded.productJasa.name,
              qty: 1,
              price: seeded.productJasa.sellPrice,
              type: 'service',
            },
          ],
          subtotal: seeded.productJasa.sellPrice,
          discount: 0,
          taxAmount: 0,
          total: seeded.productJasa.sellPrice,
          paymentType: 'tunai',
          paid: seeded.productJasa.sellPrice,
          status: 'paid',
        },
        adminToken
      );
      expect([200, 201]).toContain(trxRes.status);
      const invoiceNo = trxRes.data?.invoiceNo || trxRes.data?.invoice_no || trxRes.data?.data?.invoiceNo;

      await loginWithSession(page, server.baseUrl, api, 'admin', 'admin123', 'kasir-payment');
      await page.getByRole('button', { name: /^lunas$/i }).first().click();
      if (invoiceNo) {
        await page.getByPlaceholder(/cari nomor invoice/i).fill(invoiceNo);
      }

      const lockBtn = page.getByRole('button', { name: /terkunci|hapus/i }).first();
      await lockBtn.click();

      const dialog = page.getByRole('dialog').last();
      await expect(dialog).toBeVisible();
      await expect(dialog).toContainText(/transaksi yang sudah lunas tidak dapat dihapus/i);
      await confirmActiveDialog(page, /ok/i);

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('Paid salary slip delete lock (#/payroll): refuses deleting PAID salary slip', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      const period = new Date().toISOString().slice(0, 7);
      const genRes = await api.payroll.generateSalaries({ period }, adminToken);
      expect([200, 201]).toContain(genRes.status);

      const listRes = await api.payroll.listSalaries({ period }, adminToken);
      expect(listRes.status).toBe(200);
      const slip = listRes.data.find((s) => s.status !== 'paid') || listRes.data[0];
      expect(slip).toBeTruthy();

      if (slip.status !== 'paid') {
        const payRes = await api.payroll.paySalary(
          slip.id,
          { loan_deduction: 0, attendance_bonus: 0, overtime_pay: 0, other_deductions: 0, notes: 'E2E Pay' },
          adminToken
        );
        expect(payRes.status).toBe(200);
      }

      await loginWithSession(page, server.baseUrl, api, 'admin', 'admin123', 'payroll');
      await page.getByRole('button', { name: /slip gaji/i }).first().click();
      await expect(page.getByText(/paid/i).first()).toBeVisible();

      const delBtn = page.locator('button[title*="Hapus"], button:has-text("Hapus")').first();
      await delBtn.click();
      const dialog = page.getByRole('dialog').last();
      await expect(dialog).toBeVisible();
      await expect(dialog).toContainText(/slip gaji yang sudah berstatus paid tidak dapat dihapus/i);

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('Damaged goods over-stock, Handover empty receiver, Purchasing empty cart & Receivables overpayment boundaries', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginWithSession(page, server.baseUrl, api, 'admin', 'admin123', 'damaged-goods');

      await page.getByRole('button', { name: /laporkan kerusakan/i }).click();
      const dmgDialog = page.getByRole('dialog').last();
      await selectField(dmgDialog, /pilih barang/i, String(seeded.productBarang.id));
      await fillField(dmgDialog, { label: /jumlah rusak/i }, '9999');
      await dmgDialog.getByRole('button', { name: /simpan laporan/i }).click();
      await expect(page.getByRole('dialog').last()).toContainText(/melebihi stok/i);
      await confirmActiveDialog(page, /ok/i);

      await navigateToRoute(page, server.baseUrl, 'pembelian');
      await page.getByRole('button', { name: /simpan barang masuk/i }).click();
      await expect(page.getByText(/belum ada barang yang ditambahkan/i)).toBeVisible();

      const paidTrx = await api.transactions.create(
        {
          customerName: seeded.customer.name,
          items: [
            {
              productId: seeded.productJasa.id,
              name: seeded.productJasa.name,
              qty: 1,
              price: seeded.productJasa.sellPrice,
              type: 'service',
            },
          ],
          subtotal: seeded.productJasa.sellPrice,
          discount: 0,
          taxAmount: 0,
          total: seeded.productJasa.sellPrice,
          paymentType: 'tunai',
          paid: seeded.productJasa.sellPrice,
          status: 'paid',
        },
        adminToken
      );
      expect([200, 201]).toContain(paidTrx.status);

      await navigateToRoute(page, server.baseUrl, 'handover');
      await page.getByRole('button', { name: /serah terima/i }).first().click();
      const hoDialog = page.getByRole('dialog').last();
      await fillField(hoDialog, { label: /nama penerima barang/i }, '   ');
      await expect(hoDialog.getByRole('button', { name: /konfirmasi penyerahan/i })).toBeDisabled();
      await hoDialog.getByRole('button', { name: /batal/i }).click();

      const debtTrx = await api.transactions.create(
        {
          customerId: seeded.customer.id,
          customerName: seeded.customer.name,
          items: [
            {
              productId: seeded.productJasa.id,
              name: seeded.productJasa.name,
              qty: 1,
              price: 10000,
              type: 'service',
            },
          ],
          subtotal: 10000,
          discount: 0,
          taxAmount: 0,
          total: 10000,
          paymentType: 'cicilan',
          paid: 2000,
          status: 'debt',
        },
        adminToken
      );
      expect([200, 201]).toContain(debtTrx.status);

      await navigateToRoute(page, server.baseUrl, 'receivables');
      await page.getByRole('button', { name: /semua piutang/i }).click();
      await page.getByRole('button', { name: /^bayar$/i }).first().click();
      const paySwal = page.getByRole('dialog').last();
      await paySwal.locator('input').fill('999999');
      await paySwal.getByRole('button', { name: /proses bayar/i }).click();
      await expect(page.getByRole('dialog').last()).toContainText(/melebihi total tagihan/i);

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('Missing ID print routes render friendly fallbacks without ErrorBoundary crash', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await page.setViewportSize({ width: 1280, height: 800 });
      await loginWithSession(page, server.baseUrl, api, 'admin', 'admin123', 'print-receipt');
      await expect(page.getByText(/struk tidak ditemukan/i)).toBeVisible();
      await expect(page.getByRole('heading', { name: /terjadi kendala memuat halaman/i })).toHaveCount(0);

      await navigateToRoute(page, server.baseUrl, 'print-salary-slip');
      await expect(page.getByText(/data tidak ditemukan/i)).toBeVisible();
      await expect(page.getByRole('heading', { name: /terjadi kendala memuat halaman/i })).toHaveCount(0);

      await navigateToRoute(page, server.baseUrl, 'print-warranty-sticker');
      await expect(page.getByText(/data servis tidak ditemukan/i)).toBeVisible();
      await expect(page.getByRole('heading', { name: /terjadi kendala memuat halaman/i })).toHaveCount(0);

      collector.assertClean({ allowConsoleErrors: true });
    } finally {
      collector.detach();
    }
  });

  test('XSS escaping integrity: script/img payload in customer name renders literally without execution', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    const pfx = uniquePrefix('XSS');
    const xssPayload = `${pfx} <img src=x onerror="window.__e2eXss=true">`;
    let alertTriggered = false;
    page.on('dialog', async (dlg) => {
      alertTriggered = true;
      await dlg.dismiss();
    });

    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      const custRes = await api.customers.create(
        {
          name: xssPayload,
          phone: '081234567891',
          address: 'Jl. Uji Keamanan',
          type: 'walkin',
        },
        adminToken
      );
      expect([200, 201]).toContain(custRes.status);

      await loginWithSession(page, server.baseUrl, api, 'admin', 'admin123', 'customers');
      await page.getByPlaceholder(/cari nama/i).fill(pfx);
      await expect(page.getByText(xssPayload).first()).toBeVisible();

      const xssFlag = await page.evaluate(() => Boolean(window.__e2eXss));
      expect(xssFlag).toBe(false);
      expect(alertTriggered).toBe(false);

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });
});
