const { test, expect } = require('@playwright/test');
const { startIsolatedServer } = require('../helpers/serverHarness');
const { createApiClient } = require('../helpers/apiClient');
const { seedCoreCatalog } = require('../helpers/seedHelper');
const {
  attachErrorCollectors,
  loginWithSession,
  navigateToRoute,
  waitForPageSettled,
  fillField,
} = require('../helpers/uiHelpers');

let server;
let api;
let adminToken;
let kasirToken;
let seeded;
let bannerProduct;

test.describe('Tier 1 UI — Cashier POS, Shortcuts, Banner Calculator & Settlement', () => {
  test.beforeAll(async () => {
    server = await startIsolatedServer();
    api = createApiClient(server.baseUrl);
    const admin = await api.loginAsAdmin();
    expect(admin.status).toBe(200);
    adminToken = admin.token;

    const kasir = await api.loginAsCashier();
    expect(kasir.status).toBe(200);
    kasirToken = kasir.token;

    seeded = await seedCoreCatalog(api, adminToken, { stock: 40 });

    const bannerRes = await api.products.create(
      {
        code: `${seeded.prefix}-BNR`,
        name: `${seeded.prefix} Spanduk Flexi 280`,
        categoryId: seeded.category.id,
        buyPrice: 12000,
        sellPrice: 25000,
        stock: 0,
        minStock: 0,
        unit: 'm2',
        emoji: '🖨️',
        type: 'jasa',
      },
      adminToken
    );
    expect([200, 201]).toContain(bannerRes.status);
    bannerProduct = {
      id: bannerRes.data?.id ?? bannerRes.data?.data?.id,
      code: `${seeded.prefix}-BNR`,
      name: `${seeded.prefix} Spanduk Flexi 280`,
      sellPrice: 25000,
    };
  });

  test.afterAll(async () => {
    if (server) {
      await server.stop();
    }
  });

  test('POS loads catalog, hides TopNav/BottomNav, adds item via #pos-data-masukan, and increments qty', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginWithSession(page, server.baseUrl, api, 'kasir', 'kasir123', 'pos');

      await expect(page.getByRole('navigation', { name: /menu utama/i })).toHaveCount(0);
      const searchInput = page.locator('#pos-data-masukan');
      await expect(searchInput).toBeVisible();

      await searchInput.fill(seeded.productBarang.code);
      await expect(page.getByText(seeded.productBarang.name).first()).toBeVisible();
      await searchInput.press('Enter');

      await expect(page.getByText(seeded.productBarang.name.toUpperCase()).first()).toBeVisible();
      await expect(page.getByText(/Rp 50\.000/).first()).toBeVisible();

      await page.keyboard.press('+');
      await expect(page.getByText(/Rp 100\.000/).first()).toBeVisible();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('POS supports qty*code multiplier entry (3*SKU) for fast bulk addition', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginWithSession(page, server.baseUrl, api, 'kasir', 'kasir123', 'pos');

      const searchInput = page.locator('#pos-data-masukan');
      await expect(searchInput).toBeVisible();
      await searchInput.fill(`3*${seeded.productBarang.code}`);
      await expect(page.getByText('Qty x3')).toBeVisible();
      await searchInput.press('Enter');

      await expect(page.getByText(seeded.productBarang.name.toUpperCase()).first()).toBeVisible();
      await expect(page.getByText(/Rp 150\.000/).first()).toBeVisible();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('POS banner/m2 product triggers Banner Dimension Modal and calculates area total', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginWithSession(page, server.baseUrl, api, 'kasir', 'kasir123', 'pos');

      const searchInput = page.locator('#pos-data-masukan');
      await searchInput.fill(bannerProduct.code);
      await expect(page.getByText(bannerProduct.name).first()).toBeVisible();
      await searchInput.press('Enter');

      await expect(page.getByRole('heading', { name: bannerProduct.name })).toBeVisible();
      await expect(page.getByText(/Kalkulator Dimensi/i)).toBeVisible();

      await page.getByRole('button', { name: '2 x 1m' }).click();
      await expect(page.getByText('2 m²')).toBeVisible();
      await expect(page.getByText(/Rp 50\.000/).first()).toBeVisible();

      await page.getByRole('button', { name: /tambahkan/i }).click();
      await expect(page.getByText(bannerProduct.name.toUpperCase()).first()).toBeVisible();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('POS keyboard shortcuts F1 (Help), F3 (Customer), F7 (Calc), F9 (Discount), F10 (Recap) & Esc work', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginWithSession(page, server.baseUrl, api, 'kasir', 'kasir123', 'pos');

      const searchInput = page.locator('#pos-data-masukan');
      await searchInput.fill(seeded.productBarang.code);
      await searchInput.press('Enter');
      await expect(page.getByText(seeded.productBarang.name.toUpperCase()).first()).toBeVisible();

      await page.keyboard.press('F1');
      await expect(page.getByText(/panduan jalan pintas kasir pos/i)).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByText(/panduan jalan pintas kasir pos/i)).toBeHidden();

      await page.keyboard.press('F3');
      const custDialog = page.getByRole('dialog').last();
      await expect(custDialog).toBeVisible();
      await expect(custDialog.getByText(/PILIH DATA PELANGGAN/i)).toBeVisible();
      await custDialog.getByPlaceholder(/cari nama/i).fill(seeded.customer.name);
      await custDialog.getByText(seeded.customer.name).first().click();
      await expect(page.getByRole('button', { name: new RegExp(seeded.customer.name, 'i') })).toBeVisible();

      await page.keyboard.press('F7');
      await expect(page.getByText(/kalkulator cepat/i)).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByText(/kalkulator cepat/i)).toBeHidden();

      await page.keyboard.press('F9');
      const discDialog = page.getByRole('dialog').last();
      await expect(discDialog.getByText(/Input Diskon/i)).toBeVisible();
      await discDialog.getByRole('button', { name: '+5.000' }).click();
      await discDialog.getByRole('button', { name: /terapkan diskon/i }).click();
      await expect(page.getByText(/Rp 45\.000/).first()).toBeVisible();

      await page.keyboard.press('F10');
      await expect(page.getByText(/rekap transaksi kasir hari ini/i)).toBeVisible();
      await page.keyboard.press('Escape');
      await expect(page.getByText(/rekap transaksi kasir hari ini/i)).toBeHidden();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('POS full Tunai checkout creates persisted transaction, decrements stock, and opens receipt', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      const beforeRes = await api.products.getById(seeded.productBarang.id, adminToken);
      const stockBefore = Number(beforeRes.data?.stock ?? 0);

      await loginWithSession(page, server.baseUrl, api, 'kasir', 'kasir123', 'pos');

      const searchInput = page.locator('#pos-data-masukan');
      await searchInput.fill(`2*${seeded.productBarang.code}`);
      await searchInput.press('Enter');
      await expect(page.getByText(/Rp 100\.000/).first()).toBeVisible();

      await page.keyboard.press('F12');
      const payDialog = page.getByRole('dialog').last();
      await expect(payDialog.getByText(/PROSES PEMBAYARAN KASIR/i)).toBeVisible();

      const postPromise = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/transactions')
      );
      await payDialog.getByRole('button', { name: /proses selesai/i }).click();
      const postRes = await postPromise;
      expect([200, 201]).toContain(postRes.status());

      await expect(payDialog.getByText(/TRANSAKSI SELESAI & LUNAS/i)).toBeVisible();
      await expect(payDialog.getByRole('button', { name: /cetak nota/i })).toBeVisible();

      const afterRes = await api.products.getById(seeded.productBarang.id, adminToken);
      expect(Number(afterRes.data?.stock)).toBe(stockBefore - 2);

      const todayRes = await api.transactions.today(kasirToken);
      expect(todayRes.status).toBe(200);
      expect(todayRes.data.length).toBeGreaterThan(0);

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('POS Pending/Tunda (F6) and Restore Queue (F5) preserves and restores cart items', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginWithSession(page, server.baseUrl, api, 'kasir', 'kasir123', 'pos');

      const searchInput = page.locator('#pos-data-masukan');
      await searchInput.fill(seeded.productJasa.code);
      await searchInput.press('Enter');
      await expect(page.getByText(seeded.productJasa.name.toUpperCase()).first()).toBeVisible();

      const pendingPost = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/transactions')
      );
      await page.keyboard.press('F6');
      const pendingRes = await pendingPost;
      expect([200, 201]).toContain(pendingRes.status());

      await page.keyboard.press('F5');
      await expect(page.getByText(/Transaksi Pending \/ Tahan/i)).toBeVisible();
      await expect(page.getByText('PENDING').first()).toBeVisible();

      const delPromise = page.waitForResponse(
        (res) => res.request().method() === 'DELETE' && res.url().includes('/api/transactions/')
      );
      await page.getByText('PENDING').first().click();
      await delPromise;

      await expect(page.getByText(seeded.productJasa.name.toUpperCase()).first()).toBeVisible();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('POS Cicilan checkout settles via #/kasir-payment and reflects on #/qris-monitor & #/print-receipt', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginWithSession(page, server.baseUrl, api, 'kasir', 'kasir123', 'pos');

      const searchInput = page.locator('#pos-data-masukan');
      await searchInput.fill(seeded.productJasa.code);
      await searchInput.press('Enter');

      await page.keyboard.press('F12');
      const payDialog = page.getByRole('dialog').last();
      await payDialog.getByRole('button', { name: /cicilan/i }).click();
      await fillField(payDialog, { label: /uang masuk/i }, '4000');

      const createPromise = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/transactions')
      );
      await payDialog.getByRole('button', { name: /proses selesai/i }).click();
      const createRes = await createPromise;
      expect([200, 201]).toContain(createRes.status());
      const createdBody = await createRes.json();
      const trxId = createdBody.id || createdBody.data?.id;
      const invoiceNo = createdBody.invoiceNo || createdBody.invoice_no || createdBody.data?.invoiceNo;

      await payDialog.getByRole('button', { name: /transaksi baru/i }).click();

      await navigateToRoute(page, server.baseUrl, 'kasir-payment');
      await expect(page.getByRole('heading', { name: /pelunasan kasir/i })).toBeVisible();
      await page.getByRole('button', { name: /belum lunas/i }).first().click();
      if (invoiceNo) {
        await page.getByPlaceholder(/cari nomor invoice/i).fill(invoiceNo);
      }

      await page.getByRole('button', { name: /lunasi/i }).first().click();
      const settleDialog = page.getByRole('dialog').last();
      await expect(settleDialog.getByText(/proses pelunasan/i)).toBeVisible();
      await settleDialog.getByRole('button', { name: /qris/i }).click();

      const payPromise = page.waitForResponse(
        (res) => res.request().method() === 'PUT' && res.url().includes('/pay')
      );
      await settleDialog.getByRole('button', { name: /konfirmasi pelunasan/i }).click();
      const payRes = await payPromise;
      expect(payRes.status()).toBe(200);

      const trxCheck = await api.transactions.getById(trxId, kasirToken);
      expect(trxCheck.status).toBe(200);
      expect(trxCheck.data?.status).toBe('paid');

      await navigateToRoute(page, server.baseUrl, 'qris-monitor');
      await expect(page.getByRole('heading', { name: /monitoring qris/i })).toBeVisible();
      await expect(page.getByText(/Live •/)).toBeVisible();

      if (trxId) {
        await navigateToRoute(page, server.baseUrl, `print-receipt?id=${trxId}`);
        await expect(page.getByText(/faktur penjualan|nota pembayaran/i)).toBeVisible();
        await expect(page.getByText('LUNAS').first()).toBeVisible();
      }

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });
});
