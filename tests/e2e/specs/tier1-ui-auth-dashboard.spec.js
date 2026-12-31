const { test, expect } = require('@playwright/test');
const { startIsolatedServer } = require('../helpers/serverHarness');
const { createApiClient } = require('../helpers/apiClient');
const { uniquePrefix } = require('../helpers/seedHelper');
const {
  attachErrorCollectors,
  loginViaUi,
  loginWithSession,
  logoutViaUi,
  navigateToRoute,
  waitForPageSettled,
} = require('../helpers/uiHelpers');

let server;
let api;
let adminToken;

test.describe('Tier 1 UI — Auth, Navigation Shell, RBAC & Role Dashboards', () => {
  test.beforeAll(async () => {
    server = await startIsolatedServer();
    api = createApiClient(server.baseUrl);
    const admin = await api.loginAsAdmin();
    expect(admin.status).toBe(200);
    adminToken = admin.token;
  });

  test.afterAll(async () => {
    if (server) {
      await server.stop();
    }
  });

  test('LandingPage (#/landing) renders storefront sections and navigates to Login via Portal Kasir', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await navigateToRoute(page, server.baseUrl, 'landing');

      const nav = page.getByRole('navigation', { name: /navigasi halaman/i });
      await expect(nav).toBeVisible();
      await expect(nav.getByRole('button', { name: /layanan/i })).toBeVisible();
      await expect(nav.getByRole('button', { name: /harga/i })).toBeVisible();
      await expect(nav.getByRole('button', { name: /service mesin/i })).toBeVisible();
      await expect(nav.getByRole('button', { name: /lokasi/i })).toBeVisible();

      await expect(page.getByRole('button', { name: /lihat layanan/i })).toBeVisible();
      await expect(page.getByRole('button', { name: /request service/i })).toBeVisible();

      await page.getByRole('button', { name: /portal kasir/i }).first().click();
      await expect(page).toHaveURL(/#\/login/);
      await expect(page.getByRole('button', { name: /masuk sistem/i })).toBeVisible();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('LandingPage public service request form submits ticket and persists via API', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    const pfx = uniquePrefix('LND_SRV');
    try {
      await page.setViewportSize({ width: 1280, height: 800 });
      await navigateToRoute(page, server.baseUrl, 'landing');

      await page.locator('#srv-name').fill(`Instansi ${pfx}`);
      await page.locator('#srv-phone').fill('081234567899');
      await page.locator('#srv-model').fill('Canon iR 3245');
      await page.locator('#srv-serial').fill(`SN-${pfx}`);
      await page.locator('#srv-address').fill('Jl. Merdeka No. 12, Magetan');
      await page.locator('#srv-complaint').fill('Paper jam pada tray 2');

      const postPromise = page.waitForResponse(
        (res) => res.request().method() === 'POST' && res.url().includes('/api/service')
      );
      await page.getByRole('button', { name: /kirim tiket service/i }).click();
      const postRes = await postPromise;
      expect([200, 201]).toContain(postRes.status());

      await expect(page.getByRole('heading', { name: /permintaan service terkirim/i })).toBeVisible();

      const srvList = await api.service.list(adminToken);
      expect(srvList.status).toBe(200);
      expect(srvList.data.some((s) => (s.customerName || '').includes(pfx))).toBe(true);

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('LoginPage supports password visibility toggle and pre-auth navigation links', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await navigateToRoute(page, server.baseUrl, 'login');

      const passInput = page.locator('#login-password');
      await expect(passInput).toHaveAttribute('type', 'password');
      await passInput.fill('rahasia123');

      await page.getByRole('button', { name: /lihat kata sandi/i }).click();
      await expect(passInput).toHaveAttribute('type', 'text');
      await page.getByRole('button', { name: /sembunyikan kata sandi/i }).click();
      await expect(passInput).toHaveAttribute('type', 'password');

      await page.getByRole('button', { name: /beranda toko/i }).click();
      await expect(page).toHaveURL(/#\/landing/);

      await navigateToRoute(page, server.baseUrl, 'login');
      await page.getByRole('button', { name: /master portal/i }).click();
      await expect(page).toHaveURL(/#\/superadmin-login/);
      await expect(page.locator('#sa-username')).toBeVisible();
      await expect(page.locator('#sa-password')).toBeVisible();
      await expect(page.getByRole('button', { name: /masuk dashboard/i })).toBeVisible();

      await page.getByRole('button', { name: /login kasir \/ toko/i }).click();
      await expect(page).toHaveURL(/#\/login/);

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('Admin UI login redirects to #/dashboard, renders KPIs, TopNav groups, theme toggle, and period filter', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginViaUi(page, server.baseUrl, 'admin', 'admin123');

      await expect(page).toHaveURL(/#\/dashboard/);
      await expect(page.getByRole('heading', { name: /dashboard eksekutif/i })).toBeVisible();

      await expect(page.getByText('Omset Hari Ini')).toBeVisible();
      await expect(page.getByText('Saldo Kas')).toBeVisible();
      await expect(page.getByText('Antrean Aktif')).toBeVisible();
      await expect(page.getByText('Stok Menipis')).toBeVisible();

      const nav = page.getByRole('navigation', { name: /menu utama/i });
      await expect(nav).toBeVisible();
      for (const groupName of ['Utama', 'Operasional', 'Monitoring', 'Data Master', 'Keuangan']) {
        await expect(nav.getByRole('button', { name: new RegExp(groupName, 'i') })).toBeVisible();
      }
      await expect(page.getByRole('button', { name: /pengaturan sistem/i })).toBeVisible();
      await expect(page.getByText('DB Terhubung')).toBeVisible();

      const themeBtn = page.getByRole('button', { name: /ganti tema/i });
      await expect(themeBtn).toBeVisible();
      const initialThemeText = await themeBtn.innerText();
      await themeBtn.click();
      await expect(themeBtn).not.toHaveText(initialThemeText);

      const periodSelect = page.locator('select').filter({ hasText: /tahun berjalan|30 hari/i }).first();
      await expect(periodSelect).toBeVisible();
      await periodSelect.selectOption('THIS_MONTH');
      await expect(page.getByText('Realisasi 30 hari terakhir')).toBeVisible();
      await periodSelect.selectOption('THIS_WEEK');
      await expect(page.getByText('Realisasi 7 hari terakhir')).toBeVisible();

      await page.getByRole('button', { name: /segarkan/i }).click();
      await expect(page.getByRole('button', { name: /buka kasir pos/i })).toBeVisible();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('Cashier UI login redirects to #/dashboard with cashier-scoped TopNav permissions', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginViaUi(page, server.baseUrl, 'kasir', 'kasir123');

      await expect(page).toHaveURL(/#\/dashboard/);
      await expect(page.getByRole('heading', { name: /dashboard eksekutif/i })).toBeVisible();

      const nav = page.getByRole('navigation', { name: /menu utama/i });
      await expect(nav.getByRole('button', { name: /utama/i })).toBeVisible();
      // TopNav flattens single-item groups for kasir into direct pills: Pelanggan & Pembayaran
      await expect(nav.getByRole('button', { name: /^pelanggan$/i })).toBeVisible();
      await expect(nav.getByRole('button', { name: /^pembayaran$/i })).toBeVisible();
      await expect(nav.getByRole('button', { name: /operasional/i })).toHaveCount(0);
      await expect(page.getByRole('button', { name: /pengaturan sistem/i })).toHaveCount(0);
      await expect(nav.getByRole('button', { name: /laporan/i })).toHaveCount(0);

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('Designer UI login redirects to #/dashboard-desainer with designer-scoped TopNav', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginViaUi(page, server.baseUrl, 'desainer', 'desainer123');

      await expect(page).toHaveURL(/#\/dashboard-desainer/);
      await expect(page.getByRole('heading', { name: /workspace desainer/i })).toBeVisible();
      await expect(page.getByRole('heading', { name: /permintaan desain baru/i })).toBeVisible();
      await expect(page.getByRole('heading', { name: /riwayat desain selesai/i })).toBeVisible();

      const nav = page.getByRole('navigation', { name: /menu utama/i });
      // For desainer: Utama -> Dashboard, Monitoring -> Dashboard Desain, Data Master -> Pelanggan (all single-item pills); Operasional stays dropdown (Percetakan)
      await expect(nav.getByRole('button', { name: /^dashboard$/i })).toBeVisible();
      await expect(nav.getByRole('button', { name: /operasional/i })).toBeVisible();
      await expect(nav.getByRole('button', { name: /dashboard desain/i })).toBeVisible();
      await expect(nav.getByRole('button', { name: /pelanggan/i })).toBeVisible();
      await expect(nav.getByRole('button', { name: /kasir pos/i })).toHaveCount(0);
      await expect(nav.getByRole('button', { name: /keuangan/i })).toHaveCount(0);
      await expect(nav.getByRole('button', { name: /laporan/i })).toHaveCount(0);

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('Technician UI login redirects to #/dashboard-teknisi with technician-scoped TopNav', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginViaUi(page, server.baseUrl, 'teknisi', 'teknisi123');

      await expect(page).toHaveURL(/#\/dashboard-teknisi/);
      await expect(page.getByRole('heading', { name: /dashboard teknisi/i })).toBeVisible();
      await expect(page.getByText('Total Tiket')).toBeVisible();
      await expect(page.getByText('Menunggu')).toBeVisible();
      await expect(page.getByText('Proses Kerja')).toBeVisible();
      await expect(page.getByText('Sedang Dikerjakan')).toBeVisible();
      await expect(page.getByText('Antrean Servis Baru')).toBeVisible();

      const nav = page.getByRole('navigation', { name: /menu utama/i });
      // TopNav flattens single-item Operasional group for teknisi into direct pill: Service Fotocopy
      await expect(nav.getByRole('button', { name: /service fotocopy/i })).toBeVisible();
      await expect(nav.getByRole('button', { name: /monitoring/i })).toBeVisible();
      await expect(nav.getByRole('button', { name: /keuangan/i })).toHaveCount(0);

      const monitoringBtn = nav.getByRole('button', { name: /monitoring/i });
      await monitoringBtn.hover();
      if ((await monitoringBtn.getAttribute('aria-expanded')) !== 'true') {
        await monitoringBtn.click();
      }
      await expect(page.getByRole('button', { name: /dashboard teknisi/i })).toBeVisible();

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('Profile dropdown logout clears pos_session and keeps user on #/login after reload', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginViaUi(page, server.baseUrl, 'admin', 'admin123');
      await expect(page).toHaveURL(/#\/dashboard/);

      await logoutViaUi(page);
      await expect(page.getByRole('button', { name: /masuk sistem/i })).toBeVisible();

      await page.reload({ waitUntil: 'domcontentloaded' });
      await waitForPageSettled(page);
      await expect(page).toHaveURL(/#\/login/);

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });

  test('Dashboard quick actions navigate to POS, Cashier Payment, and Machines', async ({ page }) => {
    const collector = attachErrorCollectors(page);
    try {
      await page.setViewportSize({ width: 1440, height: 900 });
      await loginWithSession(page, server.baseUrl, api, 'admin', 'admin123', 'dashboard');

      await expect(page.getByRole('heading', { name: /dashboard eksekutif/i })).toBeVisible();

      await page.getByRole('button', { name: /lihat semua/i }).click();
      await expect(page).toHaveURL(/#\/kasir-payment/);
      await waitForPageSettled(page);

      await navigateToRoute(page, server.baseUrl, 'dashboard');
      await page.getByRole('button', { name: /^kelola$/i }).click();
      await expect(page).toHaveURL(/#\/machines/);
      await waitForPageSettled(page);

      await navigateToRoute(page, server.baseUrl, 'dashboard');
      await page.getByRole('button', { name: /buka kasir pos/i }).click();
      await expect(page).toHaveURL(/#\/pos/);
      await waitForPageSettled(page);

      collector.assertClean();
    } finally {
      collector.detach();
    }
  });
});
