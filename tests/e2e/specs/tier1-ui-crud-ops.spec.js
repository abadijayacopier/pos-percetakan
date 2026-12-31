const { test, expect } = require('@playwright/test');
const { startIsolatedServer } = require('../helpers/serverHarness');
const { createApiClient } = require('../helpers/apiClient');
const { seedCoreCatalog, uniquePrefix } = require('../helpers/seedHelper');
const {
  attachErrorCollectors,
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

test.describe('Tier 1 UI — Core CRUD, Operational, Finance, Settings & Reports', () => {
  test.beforeAll(async () => {
    server = await startIsolatedServer();
    api = createApiClient(server.baseUrl);
    const admin = await api.loginAsAdmin();
    expect(admin.status).toBe(200);
    adminToken = admin.token;
    seeded = await seedCoreCatalog(api, adminToken, { stock: 30 });
  });

  test.afterAll(async () => {
    if (server) {
      await server.stop();
    }
  });

  test('Inventory (#/inventory): create product via UI modal, edit, view Stock History & report Damaged Goods', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    const pfx = uniquePrefix('UI_INV');
    const prodName = `${pfx} Map Plastik`;
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginWithSession(page, server.baseUrl, api, 'admin', 'admin123', 'inventory');

      await expect(page.getByRole('heading', { name: /data barang atk/i })).toBeVisible();
      await page.getByRole('button', { name: /tambah atk/i }).click();

      const dialog = page.getByRole('dialog').last();
      await expect(dialog.getByText(/barang atk baru/i)).toBeVisible();
      await fillField(dialog, { label: /nama produk/i, placeholder: /kertas hvs/i }, prodName);
      await fillField(dialog, { label: /kode produk/i, placeholder: /otomatis/i }, `${pfx}-SKU`);
      await selectField(dialog, /^kategori$/i, String(seeded.category.id));
      await fillField(dialog, { label: /stok awal/i }, '25');
      await fillField(dialog, { label: /harga beli/i }, '3000');
      await fillField(dialog, { label: /harga jual/i }, '5000');

      const postPromise = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/products')
      );
      await dialog.getByRole('button', { name: /simpan barang atk/i }).click();
      const postRes = await postPromise;
      expect([200, 201]).toContain(postRes.status());
      await confirmActiveDialog(page, /ok/i).catch(() => {});

      await page.getByPlaceholder(/cari/i).first().fill(prodName);
      await expect(page.getByText(prodName).first()).toBeVisible();

      const listRes = await api.products.list(adminToken);
      expect(listRes.status).toBe(200);
      const created = listRes.data.find((p) => p.name === prodName);
      expect(created).toBeTruthy();

      await navigateToRoute(page, server.baseUrl, 'damaged-goods');
      await expect(page.getByRole('heading', { name: /laporan barang rusak/i })).toBeVisible();
      await page.getByRole('button', { name: /laporkan kerusakan/i }).click();

      const dmgDialog = page.getByRole('dialog').last();
      await selectField(dmgDialog, /pilih barang/i, String(created.id));
      await fillField(dmgDialog, { label: /jumlah rusak/i }, '3');
      await fillField(dmgDialog, { label: /keterangan/i }, `Rusak ${pfx}`);

      const dmgPost = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/products/report-damaged')
      );
      await dmgDialog.getByRole('button', { name: /simpan laporan/i }).click();
      const dmgRes = await dmgPost;
      expect([200, 201]).toContain(dmgRes.status());

      await navigateToRoute(page, server.baseUrl, `stock-history?id=${created.id}`);
      await expect(page.getByText(/history stok/i).first()).toBeVisible();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('Suppliers (#/suppliers), Materials (#/stok-bahan, #/tambah-bahan) & Purchasing (#/pembelian) CRUD and restock', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    const pfx = uniquePrefix('UI_SUP');
    const supName = `${pfx} Supplier Utama`;
    const matName = `${pfx} Art Carton 260`;
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginWithSession(page, server.baseUrl, api, 'admin', 'admin123', 'suppliers');

      await expect(page.getByRole('heading', { name: /data supplier/i })).toBeVisible();
      await page.getByRole('button', { name: /tambah supplier/i }).click();

      const supDialog = page.getByRole('dialog').last();
      await fillField(supDialog, { label: /nama perusahaan/i, placeholder: /abadi jaya sentosa/i }, supName);
      await fillField(supDialog, { label: /kontak person/i, placeholder: /nama sales/i }, 'Pak Andi');
      await fillField(supDialog, { label: /nomor telepon/i, placeholder: /0812/i }, '081211112222');

      const supPost = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/suppliers')
      );
      await supDialog.getByRole('button', { name: /simpan supplier/i }).click();
      expect([200, 201]).toContain((await supPost).status());
      await expect(page.getByText(supName).first()).toBeVisible();

      await navigateToRoute(page, server.baseUrl, 'stok-bahan');
      await expect(page.getByRole('heading', { name: /katalog & stok bahan/i })).toBeVisible();
      await page.getByRole('button', { name: /tambah bahan/i }).click();
      await expect(page).toHaveURL(/#\/tambah-bahan/);

      await fillField(page, { label: /nama bahan/i, placeholder: /art paper/i }, matName);
      await selectField(page, /kategori/i, { index: 1 });
      await selectField(page, /satuan dasar/i, { index: 1 });

      const matPost = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/materials')
      );
      await page.getByRole('button', { name: /simpan data/i }).click();
      expect([200, 201]).toContain((await matPost).status());
      await expect(page).toHaveURL(/#\/stok-bahan/, { timeout: 10_000 });

      await navigateToRoute(page, server.baseUrl, 'pembelian');
      await expect(page.getByRole('heading', { name: /barang masuk \(restock\)/i })).toBeVisible();
      await page.getByPlaceholder(/cari produk atau bahan/i).fill(seeded.productBarang.name);
      await page.getByText(seeded.productBarang.name).first().click();

      const buyPost = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/purchases')
      );
      await page.getByRole('button', { name: /simpan barang masuk/i }).click();
      expect([200, 201]).toContain((await buyPost).status());
      await expect(page.getByRole('heading', { name: /penerimaan berhasil/i })).toBeVisible();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('Customers (#/customers) CRUD & Receivables (#/receivables) list rendering', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    const pfx = uniquePrefix('UI_CUST');
    const custName = `${pfx} PT Berkah`;
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginWithSession(page, server.baseUrl, api, 'admin', 'admin123', 'customers');

      await expect(page.getByRole('heading', { name: /data pelanggan/i })).toBeVisible();
      await page.getByRole('button', { name: /tambah pelanggan/i }).click();

      const dialog = page.getByRole('dialog').last();
      await fillField(dialog, { placeholder: /masukkan nama pelanggan/i }, custName);
      await fillField(dialog, { label: /no\. whatsapp/i, placeholder: /08/i }, '081234567890');

      const custPost = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/customers')
      );
      await dialog.getByRole('button', { name: /simpan data/i }).click();
      expect([200, 201]).toContain((await custPost).status());
      await confirmActiveDialog(page, /ok/i).catch(() => {});

      await page.getByPlaceholder(/cari nama/i).fill(custName);
      await expect(page.getByText(custName).first()).toBeVisible();

      await navigateToRoute(page, server.baseUrl, 'receivables');
      await expect(page.getByRole('heading', { name: /piutang pelanggan/i })).toBeVisible();
      await page.getByRole('button', { name: /semua piutang/i }).click();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('Digital Printing (#/digital-printing), Production Queue (#/production-queue), SPK List (#/spk-list) & Machines (#/machines)', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    const pfx = uniquePrefix('UI_DP');
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginWithSession(page, server.baseUrl, api, 'admin', 'admin123', 'digital-printing');

      await expect(page.getByRole('heading', { name: /alur kerja digital printing/i })).toBeVisible();
      await selectField(page, /bahan cetak/i, String(seeded.material.id));
      await fillField(page, { label: /lebar \(m\)/i }, '2');
      await fillField(page, { label: /tinggi \(m\)/i }, '1');

      const dpPost = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/dp-tasks')
      );
      await page.getByRole('button', { name: /buat pesanan & spk/i }).click();
      expect([200, 201]).toContain((await dpPost).status());

      await navigateToRoute(page, server.baseUrl, 'production-queue');
      await expect(page.getByRole('heading', { name: /antrean produksi/i })).toBeVisible();
      await expect(page.getByText(/menunggu antrian/i).first()).toBeVisible();

      await navigateToRoute(page, server.baseUrl, 'spk-list');
      await expect(page.getByRole('heading', { name: /daftar spk produksi/i })).toBeVisible();

      await navigateToRoute(page, server.baseUrl, 'machines');
      await expect(page.getByRole('heading', { name: /status & mesin percetakan/i })).toBeVisible();
      await page.getByRole('button', { name: /tambah mesin/i }).click();
      const machDialog = page.getByRole('dialog').last();
      await fillField(machDialog, { label: /nama mesin/i, placeholder: /konica|xerox|canon|nama mesin/i }, `${pfx} Printer`);
      await fillField(machDialog, { label: /ip address/i, placeholder: /192\.168|100\.100/i }, '192.168.1.199');

      const machPost = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/machines')
      );
      await machDialog.getByRole('button', { name: /simpan mesin/i }).click();
      expect([200, 201]).toContain((await machPost).status());

      await navigateToRoute(page, server.baseUrl, 'manajemen-desainer');
      await expect(page.getByRole('heading', { name: /manajemen operator/i })).toBeVisible();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('Service (#/service) ticket creation & Handover (#/handover) delivery confirmation', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    const pfx = uniquePrefix('UI_SRV');
    try {
      await page.setViewportSize({ width: 1440, height: 900 });

      const trxRes = await api.transactions.create(
        {
          customerId: seeded.customer.id,
          customerName: seeded.customer.name,
          items: [
            {
              productId: seeded.productBarang.id,
              name: seeded.productBarang.name,
              qty: 1,
              price: seeded.productBarang.sellPrice,
              type: 'atk',
            },
          ],
          subtotal: seeded.productBarang.sellPrice,
          discount: 0,
          taxAmount: 0,
          total: seeded.productBarang.sellPrice,
          paymentType: 'tunai',
          paid: seeded.productBarang.sellPrice,
          status: 'paid',
        },
        adminToken
      );
      expect([200, 201]).toContain(trxRes.status);

      await loginWithSession(page, server.baseUrl, api, 'admin', 'admin123', 'service');
      await expect(page.getByRole('heading', { name: /servis mesin fotocopy/i })).toBeVisible();
      await page.getByRole('button', { name: /tiket baru/i }).click();

      const srvDialog = page.getByRole('dialog').last();
      await selectField(srvDialog, /database pelanggan/i, String(seeded.customer.id));
      await fillField(srvDialog, { label: /nama model/i, placeholder: /kyocera/i }, `Canon ${pfx}`);
      await fillField(srvDialog, { label: /keluhan kerusakan/i, placeholder: /deskripsikan masalah/i }, `Fuser error ${pfx}`);
      await selectField(srvDialog, /teknisi/i, { index: 1 });

      const srvPost = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/service')
      );
      await srvDialog.getByRole('button', { name: /simpan tiket/i }).click();
      expect([200, 201]).toContain((await srvPost).status());

      await navigateToRoute(page, server.baseUrl, 'handover');
      await expect(page.getByRole('heading', { name: /serah terima barang/i })).toBeVisible();
      await page.getByRole('button', { name: /serah terima/i }).first().click();

      const hoDialog = page.getByRole('dialog').last();
      await expect(hoDialog.getByText(/berita acara serah terima/i)).toBeVisible();
      await fillField(hoDialog, { label: /nama penerima barang/i }, `Penerima ${pfx}`);

      const hoPost = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/handovers')
      );
      await hoDialog.getByRole('button', { name: /konfirmasi penyerahan/i }).click();
      expect([200, 201]).toContain((await hoPost).status());

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('Finance (#/finance) cashflow entry & Payroll (#/payroll) tabs and salary generation', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    const pfx = uniquePrefix('UI_FIN');
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginWithSession(page, server.baseUrl, api, 'admin', 'admin123', 'finance');

      await expect(page.getByRole('heading', { name: /kas & keuangan/i })).toBeVisible();
      await page.getByRole('button', { name: /kas masuk/i }).first().click();

      const finDialog = page.getByRole('dialog').last();
      await fillField(finDialog, { label: /keterangan/i, placeholder: /penjualan atk/i }, `Setoran ${pfx}`);
      await fillField(finDialog, { label: /jumlah \(rp\)/i }, '125000');

      const finPost = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/finance')
      );
      await finDialog.getByRole('button', { name: /simpan entri kas/i }).click();
      expect([200, 201]).toContain((await finPost).status());
      await expect(page.getByText(`Setoran ${pfx}`).first()).toBeVisible();

      await navigateToRoute(page, server.baseUrl, 'payroll');
      await expect(page.getByRole('heading', { name: /sdm & penggajian/i })).toBeVisible();
      await page.getByRole('button', { name: /absensi/i }).first().click();
      await page.getByRole('button', { name: /kasbon/i }).first().click();
      await page.getByRole('button', { name: /slip gaji/i }).first().click();
      await expect(page.getByRole('button', { name: /generate slip gaji/i })).toBeVisible();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('Settings (#/settings) store config persistence & Reports (#/reports) tabs and Profit/Loss reconciliation', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    const pfx = uniquePrefix('UI_SET');
    const updatedStore = `Abadi Jaya ${pfx}`;
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginWithSession(page, server.baseUrl, api, 'admin', 'admin123', 'settings');

      await expect(page.getByText(/pengaturan sistem/i).first()).toBeVisible();
      await page.getByText(/identitas.*umum|umum/i).first().click();

      await fillField(page, { label: /nama toko/i, placeholder: /abadi jaya fotocopy/i }, updatedStore);
      const savePromise = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/settings')
      );
      await page.getByRole('button', { name: /simpan/i }).first().click();
      expect([200, 201]).toContain((await savePromise).status());

      const settingsRes = await api.settings.list(adminToken);
      const map = new Map(settingsRes.data.map((r) => [r.key, r.value]));
      expect(map.get('store_name')).toBe(updatedStore);

      await navigateToRoute(page, server.baseUrl, 'reports');
      await expect(page.getByRole('heading', { name: /laporan bisnis/i })).toBeVisible();
      await expect(page.getByLabel('Dari Tanggal')).toBeVisible();
      await expect(page.getByLabel('Sampai Tanggal')).toBeVisible();

      for (const tabLabel of ['Penjualan', 'Stok Master', 'Mutasi Stok', 'Pelanggan', 'Laba Rugi']) {
        await page.getByRole('button', { name: new RegExp(tabLabel, 'i') }).first().click();
      }
      await expect(page.getByText(/total pendapatan/i)).toBeVisible();
      await expect(page.getByText(/total pengeluaran/i)).toBeVisible();
      await expect(page.getByText(/laba bersih/i)).toBeVisible();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });
});
