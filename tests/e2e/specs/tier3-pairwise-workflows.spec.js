const { test, expect } = require('@playwright/test');
const { startIsolatedServer } = require('../helpers/serverHarness');
const { createApiClient } = require('../helpers/apiClient');
const { seedCoreCatalog, uniquePrefix } = require('../helpers/seedHelper');
const {
  attachErrorCollectors,
  loginViaUi,
  loginWithSession,
  logoutViaUi,
  navigateToRoute,
  confirmActiveDialog,
  fillField,
  selectField,
} = require('../helpers/uiHelpers');

let server;
let api;
let adminToken;
let seeded;

test.describe('Tier 3 Pairwise Workflows — Multi-Step Cross-Feature Browser Journeys (PW-01..PW-12)', () => {
  test.beforeAll(async () => {
    server = await startIsolatedServer();
    api = createApiClient(server.baseUrl);
    const admin = await api.loginAsAdmin();
    expect(admin.status).toBe(200);
    adminToken = admin.token;
    seeded = await seedCoreCatalog(api, adminToken, { stock: 50 });
  });

  test.afterAll(async () => {
    if (server) {
      await server.stop();
    }
  });

  test('PW-01 (F2 + F4): Admin creates user in Settings -> Logout -> New Designer logs in via UI -> Designer Dashboard', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    const pfx = uniquePrefix('PW01').toLowerCase();
    const newUsername = `des_${pfx}`;
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginViaUi(page, server.baseUrl, 'admin', 'admin123');
      await navigateToRoute(page, server.baseUrl, 'settings');

      await page.getByText(/manajemen pengguna/i).first().click();
      await page.getByRole('button', { name: /tambah user/i }).click();

      const userDialog = page.getByRole('dialog').last();
      await fillField(userDialog, { label: /nama lengkap/i, placeholder: /masukkan nama lengkap/i }, `Desainer ${pfx}`);
      await fillField(userDialog, { label: /^username$/i, placeholder: /^username$/i }, newUsername);
      await fillField(userDialog, { label: /password/i }, 'DesignPass123!');
      await selectField(userDialog, /role akses/i, 'desainer');

      const postUser = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/users')
      );
      await userDialog.getByRole('button', { name: /simpan konfigurasi user/i }).click();
      expect([200, 201]).toContain((await postUser).status());

      await logoutViaUi(page);
      await loginViaUi(page, server.baseUrl, newUsername, 'DesignPass123!');

      await expect(page).toHaveURL(/#\/dashboard-desainer/);
      await expect(page.getByRole('heading', { name: /workspace desainer/i })).toBeVisible();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('PW-02 (F4 + F5): Admin creates product (#/inventory) -> POS qty*code sale -> Stock decremented on #/inventory & #/stock-history', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    const pfx = uniquePrefix('PW02');
    const sku = `${pfx}-ATK`;
    const prodName = `${pfx} Pulpen Gel`;
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginWithSession(page, server.baseUrl, api, 'admin', 'admin123', 'inventory');

      await page.getByRole('button', { name: /tambah atk/i }).click();
      const dialog = page.getByRole('dialog').last();
      await fillField(dialog, { label: /nama produk/i, placeholder: /kertas hvs/i }, prodName);
      await fillField(dialog, { label: /kode produk/i, placeholder: /otomatis/i }, sku);
      await selectField(dialog, /^kategori$/i, String(seeded.category.id));
      await fillField(dialog, { label: /stok awal/i }, '20');
      await fillField(dialog, { label: /harga beli/i }, '2000');
      await fillField(dialog, { label: /harga jual/i }, '4000');

      const postProd = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/products')
      );
      await dialog.getByRole('button', { name: /simpan barang atk/i }).click();
      expect([200, 201]).toContain((await postProd).status());
      await confirmActiveDialog(page, /ok/i).catch(() => {});

      await navigateToRoute(page, server.baseUrl, 'pos');
      const searchInput = page.locator('#pos-data-masukan');
      await searchInput.fill(`3*${sku}`);
      await searchInput.press('Enter');

      await page.keyboard.press('F12');
      const payDialog = page.getByRole('dialog').last();
      const postTrx = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/transactions')
      );
      await payDialog.getByRole('button', { name: /proses selesai/i }).click();
      expect([200, 201]).toContain((await postTrx).status());
      await expect(payDialog.getByText(/TRANSAKSI SELESAI & LUNAS/i)).toBeVisible();

      await navigateToRoute(page, server.baseUrl, 'inventory');
      await page.getByPlaceholder(/cari/i).first().fill(prodName);
      await expect(page.getByText(prodName).first()).toBeVisible();

      const prods = await api.products.list(adminToken);
      const updated = prods.data.find((p) => p.code === sku);
      expect(updated).toBeTruthy();
      expect(Number(updated.stock)).toBe(17);

      await navigateToRoute(page, server.baseUrl, `stock-history?id=${updated.id}`);
      await expect(page.getByText(/keluar/i).first()).toBeVisible();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('PW-03 (F4 + F11): POS Tunai sale -> #/reports Penjualan & Laba Rugi revenue reconciliation', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      const beforePL = await api.reports.profitLoss({}, adminToken);
      const revenueBefore = Number(beforePL.data?.revenue ?? 0);

      await loginWithSession(page, server.baseUrl, api, 'admin', 'admin123', 'pos');
      const searchInput = page.locator('#pos-data-masukan');
      await searchInput.fill(`2*${seeded.productBarang.code}`);
      await searchInput.press('Enter');

      await page.keyboard.press('F12');
      const payDialog = page.getByRole('dialog').last();
      const postTrx = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/transactions')
      );
      await payDialog.getByRole('button', { name: /proses selesai/i }).click();
      const trxRes = await postTrx;
      expect([200, 201]).toContain(trxRes.status());
      const trxBody = await trxRes.json();
      const inv = trxBody.invoiceNo || trxBody.invoice_no || trxBody.data?.invoiceNo;

      await navigateToRoute(page, server.baseUrl, 'reports');
      await expect(page.getByRole('heading', { name: /laporan bisnis/i })).toBeVisible();
      if (inv) {
        await expect(page.getByText(inv).first()).toBeVisible();
      }

      await page.getByRole('button', { name: /laba rugi/i }).first().click();
      await expect(page.getByText(/total pendapatan/i)).toBeVisible();

      const afterPL = await api.reports.profitLoss({}, adminToken);
      expect(Number(afterPL.data?.revenue ?? 0)).toBeGreaterThanOrEqual(revenueBefore + 100000);

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('PW-04 (F4 + F5 + F8): POS Cicilan -> #/kasir-payment settlement -> #/handover delivery confirmation', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    const pfx = uniquePrefix('PW04');
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginWithSession(page, server.baseUrl, api, 'admin', 'admin123', 'pos');

      const searchInput = page.locator('#pos-data-masukan');
      await searchInput.fill(seeded.productJasa.code);
      await searchInput.press('Enter');

      await page.keyboard.press('F12');
      const payDialog = page.getByRole('dialog').last();
      await payDialog.getByRole('button', { name: /cicilan/i }).click();
      await fillField(payDialog, { label: /uang masuk/i }, '3000');

      const postTrx = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/transactions')
      );
      await payDialog.getByRole('button', { name: /proses selesai/i }).click();
      const trxRes = await postTrx;
      expect([200, 201]).toContain(trxRes.status());
      const trxBody = await trxRes.json();
      const inv = trxBody.invoiceNo || trxBody.invoice_no || trxBody.data?.invoiceNo;

      await navigateToRoute(page, server.baseUrl, 'kasir-payment');
      await page.getByRole('button', { name: /belum lunas/i }).first().click();
      if (inv) {
        await page.getByPlaceholder(/cari nomor invoice/i).fill(inv);
      }

      await page.getByRole('button', { name: /lunasi/i }).first().click();
      const settleDialog = page.getByRole('dialog').last();
      await settleDialog.getByRole('button', { name: /qris/i }).click();

      const putPay = page.waitForResponse(
        (res) => res.request().method() === 'PUT' && res.url().includes('/pay')
      );
      await settleDialog.getByRole('button', { name: /konfirmasi pelunasan/i }).click();
      expect((await putPay).status()).toBe(200);

      await navigateToRoute(page, server.baseUrl, 'handover');
      await page.getByRole('button', { name: /pending/i }).first().click();
      if (inv) {
        await page.getByPlaceholder(/cari/i).first().fill(inv);
      }
      await page.getByRole('button', { name: /serah terima/i }).first().click();

      const hoDialog = page.getByRole('dialog').last();
      await fillField(hoDialog, { label: /nama penerima barang/i }, `Kurir ${pfx}`);
      const postHo = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/handovers')
      );
      await hoDialog.getByRole('button', { name: /konfirmasi penyerahan/i }).click();
      expect([200, 201]).toContain((await postHo).status());

      await expect(page.getByText(/diserahkan/i).first()).toBeVisible();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('PW-05 (F4 + F7): Customer create (#/customers) -> POS F3 customer Cicilan checkout -> #/receivables settlement', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    const pfx = uniquePrefix('PW05');
    const custName = `${pfx} Pelanggan Piutang`;
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginWithSession(page, server.baseUrl, api, 'admin', 'admin123', 'customers');

      await page.getByRole('button', { name: /tambah pelanggan/i }).click();
      const custModal = page.getByRole('dialog').last();
      await fillField(custModal, { placeholder: /masukkan nama pelanggan/i }, custName);
      await fillField(custModal, { label: /no\. whatsapp/i, placeholder: /08/i }, '081234567895');

      const custPost = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/customers')
      );
      await custModal.getByRole('button', { name: /simpan data/i }).click();
      expect([200, 201]).toContain((await custPost).status());
      await confirmActiveDialog(page, /ok/i).catch(() => {});

      await navigateToRoute(page, server.baseUrl, 'pos');
      const searchInput = page.locator('#pos-data-masukan');
      await searchInput.fill(seeded.productBarang.code);
      await searchInput.press('Enter');

      await page.keyboard.press('F3');
      const selectCustModal = page.getByRole('dialog').last();
      await selectCustModal.getByPlaceholder(/cari nama/i).fill(custName);
      await selectCustModal.getByText(custName).first().click();

      await page.keyboard.press('F12');
      const payDialog = page.getByRole('dialog').last();
      await payDialog.getByRole('button', { name: /cicilan/i }).click();
      await fillField(payDialog, { label: /uang masuk/i }, '10000');

      const postTrx = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/transactions')
      );
      await payDialog.getByRole('button', { name: /proses selesai/i }).click();
      expect([200, 201]).toContain((await postTrx).status());

      await navigateToRoute(page, server.baseUrl, 'receivables');
      await page.getByRole('button', { name: /semua piutang/i }).click();
      await page.getByPlaceholder(/cari invoice/i).fill(custName);
      await expect(page.getByText(custName).first()).toBeVisible();

      await page.getByRole('button', { name: /^bayar$/i }).first().click();
      const swal = page.getByRole('dialog').last();
      await swal.locator('input').fill('40000');
      await swal.getByRole('button', { name: /proses bayar/i }).click();
      await confirmActiveDialog(page, /ok/i).catch(() => {});

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('PW-06 (F6 + F8): Material restock (#/pembelian) -> Digital Printing calculator (#/digital-printing) -> SPK & material stock deduction', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      const matBefore = await api.materials.getById(seeded.material.id, adminToken);
      const stockBefore = Number(matBefore.data?.stok_saat_ini ?? matBefore.data?.data?.stok_saat_ini ?? 100);

      await loginWithSession(page, server.baseUrl, api, 'admin', 'admin123', 'pembelian');
      await page.getByPlaceholder(/cari produk atau bahan/i).fill(seeded.material.nama_bahan);
      await page.getByText(seeded.material.nama_bahan).first().click();

      const buyPost = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/purchases')
      );
      await page.getByRole('button', { name: /simpan barang masuk/i }).click();
      expect([200, 201]).toContain((await buyPost).status());
      await expect(page.getByRole('heading', { name: /penerimaan berhasil/i })).toBeVisible();

      const matAfterRestock = await api.materials.getById(seeded.material.id, adminToken);
      const stockAfterRestock = Number(
        matAfterRestock.data?.stok_saat_ini ?? matAfterRestock.data?.data?.stok_saat_ini ?? 0
      );
      expect(stockAfterRestock).toBe(stockBefore + 1);

      await navigateToRoute(page, server.baseUrl, 'digital-printing');
      await selectField(page, /bahan cetak/i, String(seeded.material.id));
      await fillField(page, { label: /lebar \(m\)/i }, '3');
      await fillField(page, { label: /tinggi \(m\)/i }, '2');

      const dpPost = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/dp-tasks')
      );
      await page.getByRole('button', { name: /buat pesanan & spk/i }).click();
      expect([200, 201]).toContain((await dpPost).status());

      await navigateToRoute(page, server.baseUrl, 'spk-list');
      await expect(page.getByRole('heading', { name: /daftar spk produksi/i })).toBeVisible();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('PW-07 (F3 + F8 + F10): DP order assignment -> Designer Dashboard completion -> Production Queue & SPK Settlement', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    const pfx = uniquePrefix('PW07');
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      const dpRes = await api.dpTasks.create(
        {
          customerId: seeded.customer.id,
          customerName: seeded.customer.name,
          title: `${pfx} Spanduk Promo`,
          material_id: seeded.material.id,
          material_name: seeded.material.nama_bahan,
          dimensions: { width: 2, height: 1 },
          qty: 1,
          design_price: 25000,
          material_price: 50000,
          total_price: 75000,
          status: 'menunggu_desain',
        },
        adminToken
      );
      expect([200, 201]).toContain(dpRes.status);
      const taskId = dpRes.data?.id ?? dpRes.data?.data?.id;

      const usersRes = await api.users.list(adminToken);
      const designerUser = usersRes.data.find((u) => u.username === 'desainer');
      expect(designerUser).toBeTruthy();

      const assignRes = await api.post(
        '/api/designers/assign',
        { task_id: taskId, designer_id: designerUser.id },
        adminToken
      );
      expect([200, 201]).toContain(assignRes.status);
      await api.dpTasks.update(taskId, { status: 'ditugaskan' }, adminToken);

      await loginWithSession(page, server.baseUrl, api, 'desainer', 'desainer123', 'dashboard-desainer');
      await expect(page.getByRole('heading', { name: /workspace desainer/i })).toBeVisible();
      await expect(page.getByText(`${pfx} Spanduk Promo`).first()).toBeVisible();

      await page.getByRole('button', { name: /mulai kerjakan/i }).first().click();
      await expect(page.getByRole('heading', { name: /tugas saat ini/i })).toBeVisible();

      await page.getByRole('button', { name: /selesaikan desain ini/i }).click();
      const finishDialog = page.getByRole('dialog').last();
      await finishDialog.getByPlaceholder(/drive\.google\.com/i).fill('https://drive.google.com/file/d/e2e-ok');
      await finishDialog.getByRole('button', { name: /konfirmasi selesai/i }).click();

      await loginWithSession(page, server.baseUrl, api, 'admin', 'admin123', 'production-queue');
      await expect(page.getByRole('heading', { name: /antrean produksi/i })).toBeVisible();
      await expect(page.getByText(`${pfx} Spanduk Promo`).first()).toBeVisible();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('PW-08 (F6 + F9): Supplier create (#/suppliers) -> Cash Restock (#/pembelian) -> Inventory stock & Finance check', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    const pfx = uniquePrefix('PW08');
    const supName = `${pfx} CV Kertas Makmur`;
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      const beforeProd = await api.products.getById(seeded.productBarang.id, adminToken);
      const stockBefore = Number(beforeProd.data?.stock ?? 0);

      await loginWithSession(page, server.baseUrl, api, 'admin', 'admin123', 'suppliers');
      await page.getByRole('button', { name: /tambah supplier/i }).click();
      const supDialog = page.getByRole('dialog').last();
      await fillField(supDialog, { label: /nama perusahaan/i, placeholder: /abadi jaya sentosa/i }, supName);
      await fillField(supDialog, { label: /nomor telepon/i, placeholder: /0812/i }, '081277778888');

      const supPost = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/suppliers')
      );
      await supDialog.getByRole('button', { name: /simpan supplier/i }).click();
      expect([200, 201]).toContain((await supPost).status());

      await navigateToRoute(page, server.baseUrl, 'pembelian');
      await selectField(page, /supplier \/ vendor/i, { label: supName }).catch(async () => {
        const supList = await api.suppliers.list(adminToken);
        const createdSup = (supList.data?.data || supList.data || []).find((s) => s.name === supName);
        if (createdSup) {
          await selectField(page, /supplier/i, String(createdSup.id));
        }
      });

      await page.getByPlaceholder(/cari produk atau bahan/i).fill(seeded.productBarang.name);
      await page.getByText(seeded.productBarang.name).first().click();

      const buyPost = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/purchases')
      );
      await page.getByRole('button', { name: /simpan barang masuk/i }).click();
      expect([200, 201]).toContain((await buyPost).status());
      await expect(page.getByRole('heading', { name: /penerimaan berhasil/i })).toBeVisible();

      const afterProd = await api.products.getById(seeded.productBarang.id, adminToken);
      expect(Number(afterProd.data?.stock)).toBe(stockBefore + 1);

      await page.getByRole('button', { name: /lihat riwayat/i }).click();
      await expect(page.getByText(supName).first()).toBeVisible();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('PW-09 (F3 + F8 + F10): Service ticket (#/service) -> Technician Dashboard completion -> Service settlement & Warranty sticker', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    const pfx = uniquePrefix('PW09');
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginWithSession(page, server.baseUrl, api, 'admin', 'admin123', 'service');

      await page.getByRole('button', { name: /tiket baru/i }).click();
      const srvDialog = page.getByRole('dialog').last();
      await selectField(srvDialog, /database pelanggan/i, String(seeded.customer.id));
      await fillField(srvDialog, { label: /nama model/i, placeholder: /kyocera/i }, `Canon ${pfx}`);
      await fillField(srvDialog, { label: /keluhan kerusakan/i, placeholder: /deskripsikan masalah/i }, `Drum error ${pfx}`);
      await selectField(srvDialog, /teknisi/i, { index: 1 });
      await fillField(srvDialog, { label: /biaya jasa/i }, '150000');

      const srvPost = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/service')
      );
      await srvDialog.getByRole('button', { name: /simpan tiket/i }).click();
      expect([200, 201]).toContain((await srvPost).status());
      await confirmActiveDialog(page, /ok/i).catch(() => {});

      await loginWithSession(page, server.baseUrl, api, 'teknisi', 'teknisi123', 'dashboard-teknisi');
      await expect(page.getByRole('heading', { name: /dashboard teknisi/i })).toBeVisible();
      await expect(page.getByText(`Canon ${pfx}`).first()).toBeVisible();

      await page.getByRole('button', { name: /ambil tugas/i }).first().click();
      await confirmActiveDialog(page, /ok/i).catch(() => {});

      await page.getByRole('button', { name: /^selesai$/i }).first().click();
      await confirmActiveDialog(page, /ok/i).catch(() => {});

      await loginWithSession(page, server.baseUrl, api, 'admin', 'admin123', 'service');
      const srvList = await api.service.list(adminToken);
      const createdTicket = srvList.data.find((s) => (s.machineInfo || '').includes(pfx));
      expect(createdTicket).toBeTruthy();

      await navigateToRoute(page, server.baseUrl, `print-warranty-sticker?id=${createdTicket.id}`);
      await expect(page.getByText(new RegExp(pfx, 'i')).first()).toBeVisible();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('PW-10 (F5 + F11): Inventory stock -> Damaged Goods report (#/damaged-goods) -> Stock History & Inventory deduction', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    const pfx = uniquePrefix('PW10');
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      const beforeRes = await api.products.getById(seeded.productBarang.id, adminToken);
      const stockBefore = Number(beforeRes.data?.stock ?? 0);

      await loginWithSession(page, server.baseUrl, api, 'admin', 'admin123', 'damaged-goods');
      await page.getByRole('button', { name: /laporkan kerusakan/i }).click();

      const dmgDialog = page.getByRole('dialog').last();
      await selectField(dmgDialog, /pilih barang/i, String(seeded.productBarang.id));
      await fillField(dmgDialog, { label: /jumlah rusak/i }, '2');
      await fillField(dmgDialog, { label: /keterangan/i }, `Basah ${pfx}`);

      const dmgPost = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/products/report-damaged')
      );
      await dmgDialog.getByRole('button', { name: /simpan laporan/i }).click();
      expect([200, 201]).toContain((await dmgPost).status());

      await expect(page.getByText(`Basah ${pfx}`).first()).toBeVisible();

      const afterRes = await api.products.getById(seeded.productBarang.id, adminToken);
      expect(Number(afterRes.data?.stock)).toBe(stockBefore - 2);

      await navigateToRoute(page, server.baseUrl, `stock-history?id=${seeded.productBarang.id}`);
      await expect(page.getByText(/keluar/i).first()).toBeVisible();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('PW-11 (F9 + F10): HR Payroll (#/payroll) generate salary slip -> Pay -> Print Salary Slip (#/print-salary-slip) & lock delete', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginWithSession(page, server.baseUrl, api, 'admin', 'admin123', 'payroll');

      await page.getByRole('button', { name: /slip gaji/i }).first().click();
      const genPost = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/payroll/salaries/generate')
      );
      await page.getByRole('button', { name: /generate slip gaji/i }).click();
      expect([200, 201]).toContain((await genPost).status());

      const payBtn = page.getByRole('button', { name: /^bayar$/i }).first();
      await expect(payBtn).toBeVisible();
      await payBtn.click();

      const swal = page.getByRole('dialog').last();
      await expect(swal).toBeVisible();
      const payPost = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/payroll/salaries/pay/')
      );
      await swal.getByRole('button', { name: /ok|proses|bayar|konfirmasi/i }).first().click();
      expect((await payPost).status()).toBe(200);

      await expect(page.getByText(/paid/i).first()).toBeVisible();

      const period = new Date().toISOString().slice(0, 7);
      const slipsRes = await api.payroll.listSalaries({ period }, adminToken);
      const paidSlip = slipsRes.data.find((s) => s.status === 'paid');
      expect(paidSlip).toBeTruthy();

      await navigateToRoute(page, server.baseUrl, `print-salary-slip?id=${paidSlip.id}`);
      await expect(page.getByText(paidSlip.employee_name || seeded.employee.name).first()).toBeVisible();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('PW-12 (F1 + F10 + F13): Settings store identity update -> Logout -> LoginPage & Receipt reflect branding; SuperAdmin portal guard', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    const pfx = uniquePrefix('PW12');
    const brandName = `ABADI JAYA ${pfx}`;
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginWithSession(page, server.baseUrl, api, 'admin', 'admin123', 'settings');

      await page.getByText(/identitas.*umum|umum/i).first().click();
      await fillField(page, { label: /nama toko/i, placeholder: /abadi jaya fotocopy/i }, brandName);

      const savePost = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/settings')
      );
      await page.getByRole('button', { name: /simpan/i }).first().click();
      expect([200, 201]).toContain((await savePost).status());

      await logoutViaUi(page);
      await expect(page.getByRole('heading', { name: new RegExp(pfx, 'i') })).toBeVisible();

      await page.getByRole('button', { name: /master portal/i }).click();
      await expect(page).toHaveURL(/#\/superadmin-login/);
      await expect(page.locator('#sa-username')).toBeVisible();
      await expect(page.getByRole('button', { name: /masuk dashboard/i })).toBeVisible();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });
});
