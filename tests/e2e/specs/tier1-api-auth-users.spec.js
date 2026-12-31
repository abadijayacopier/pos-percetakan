const { test, expect } = require('@playwright/test');
const { getSharedServer, stopSharedServer } = require('../helpers/serverHarness');
const { createApiClient } = require('../helpers/apiClient');
const { uniquePrefix } = require('../helpers/seedHelper');

let server;
let api;
let adminToken;

test.describe('Tier 1 API — Auth, Users RBAC, Settings/License & SuperAdmin Contract', () => {
  test.beforeAll(async () => {
    server = await getSharedServer();
    api = createApiClient(server.baseUrl);
    const admin = await api.loginAsAdmin();
    expect(admin.status).toBe(200);
    adminToken = admin.token;
  });

  test.afterAll(async () => {
    await stopSharedServer();
  });

  test.describe('Authentication & Mode Info', () => {
    test('admin login returns 200, JWT token, and user payload', async () => {
      const res = await api.loginAsAdmin();
      expect(res.status).toBe(200);
      expect(res.data.success).toBe(true);
      expect(typeof res.token).toBe('string');
      expect(res.token.split('.')).toHaveLength(3);
      expect(res.user).toMatchObject({
        username: 'admin',
        role: 'admin',
      });
      expect(res.user.id).toBeTruthy();
    });

    test('kasir login returns 200, JWT token, and kasir role', async () => {
      const res = await api.loginAsCashier();
      expect(res.status).toBe(200);
      expect(res.token).toBeTruthy();
      expect(res.user).toMatchObject({ username: 'kasir', role: 'kasir' });
    });

    test('desainer login returns 200, JWT token, and desainer role', async () => {
      const res = await api.loginAsDesigner();
      expect(res.status).toBe(200);
      expect(res.token).toBeTruthy();
      expect(res.user).toMatchObject({ username: 'desainer', role: 'desainer' });
    });

    test('teknisi login returns 200, JWT token, and teknisi role', async () => {
      const res = await api.loginAsTechnician();
      expect(res.status).toBe(200);
      expect(res.token).toBeTruthy();
      expect(res.user).toMatchObject({ username: 'teknisi', role: 'teknisi' });
    });

    test('GET /api/auth/info returns standalone mode and isSaaS false', async () => {
      const res = await api.auth.info();
      expect(res.status).toBe(200);
      expect(res.data).toMatchObject({
        mode: 'standalone',
        isSaaS: false,
      });
    });
  });

  test.describe('Users Management & CRUD', () => {
    test('GET /api/users returns seeded users list for admin', async () => {
      const res = await api.users.list(adminToken);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.data)).toBe(true);
      const usernames = res.data.map((u) => u.username);
      expect(usernames).toContain('admin');
      expect(usernames).toContain('kasir');
    });

    test('POST /api/users creates user with non-null string/valid id', async () => {
      const pfx = uniquePrefix('USR').toLowerCase();
      const createRes = await api.users.create(
        {
          name: `User ${pfx}`,
          username: `user_${pfx}`,
          password: 'Password123!',
          role: 'kasir',
          isActive: true,
        },
        adminToken
      );
      expect([200, 201]).toContain(createRes.status);
      expect(createRes.data.id).toBeTruthy();
      expect(createRes.data.id).not.toBeNull();
      expect(createRes.data.username).toBe(`user_${pfx}`);

      await api.users.remove(createRes.data.id, adminToken);
    });

    test('newly created user can log in immediately with assigned role', async () => {
      const pfx = uniquePrefix('ULOGIN').toLowerCase();
      const username = `login_${pfx}`;
      const createRes = await api.users.create(
        {
          name: `Login ${pfx}`,
          username,
          password: 'InitialPass123',
          role: 'desainer',
          isActive: true,
        },
        adminToken
      );
      expect([200, 201]).toContain(createRes.status);
      expect(createRes.data.id).toBeTruthy();

      const loginRes = await api.login(username, 'InitialPass123');
      expect(loginRes.status).toBe(200);
      expect(loginRes.token).toBeTruthy();
      expect(loginRes.user.role).toBe('desainer');

      await api.users.remove(createRes.data.id, adminToken);
    });

    test('PUT /api/users/:id updates name, role, and password and allows login with new password', async () => {
      const pfx = uniquePrefix('UUPD').toLowerCase();
      const username = `upd_${pfx}`;
      const createRes = await api.users.create(
        {
          name: `Before ${pfx}`,
          username,
          password: 'OldPass123',
          role: 'kasir',
          isActive: true,
        },
        adminToken
      );
      expect([200, 201]).toContain(createRes.status);
      const userId = createRes.data.id;
      expect(userId).toBeTruthy();

      const updRes = await api.users.update(
        userId,
        {
          name: `After ${pfx}`,
          username,
          password: 'NewPass456',
          role: 'teknisi',
          isActive: true,
        },
        adminToken
      );
      expect(updRes.status).toBe(200);

      const oldLogin = await api.login(username, 'OldPass123');
      expect(oldLogin.status).toBe(401);

      const newLogin = await api.login(username, 'NewPass456');
      expect(newLogin.status).toBe(200);
      expect(newLogin.user.role).toBe('teknisi');
      expect(newLogin.user.name).toBe(`After ${pfx}`);

      await api.users.remove(userId, adminToken);
    });

    test('DELETE /api/users/:id removes user and revokes future logins', async () => {
      const pfx = uniquePrefix('UDEL').toLowerCase();
      const username = `del_${pfx}`;
      const createRes = await api.users.create(
        {
          name: `Delete ${pfx}`,
          username,
          password: 'DeletePass123',
          role: 'kasir',
          isActive: true,
        },
        adminToken
      );
      expect([200, 201]).toContain(createRes.status);
      const userId = createRes.data.id;
      expect(userId).toBeTruthy();

      const delRes = await api.users.remove(userId, adminToken);
      expect(delRes.status).toBe(200);

      const listRes = await api.users.list(adminToken);
      expect(listRes.status).toBe(200);
      expect(listRes.data.some((u) => u.username === username)).toBe(false);

      const loginAfter = await api.login(username, 'DeletePass123');
      expect(loginAfter.status).toBe(401);
    });
  });

  test.describe('Settings, Health & License', () => {
    test('GET /api/settings/public returns 200 array without auth or shopId', async () => {
      const res = await api.settings.getPublic();
      expect(res.status).toBe(200);
      expect(Array.isArray(res.data)).toBe(true);
    });

    test('GET /api/settings returns KV array for authenticated user', async () => {
      const res = await api.settings.list(adminToken);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.data)).toBe(true);
    });

    test('POST /api/settings upserts settings and persists round-trip', async () => {
      const pfx = uniquePrefix('SET');
      const storeName = `POS Abadi Jaya ${pfx}`;
      const saveRes = await api.settings.upsert(
        [
          { key: 'store_name', value: storeName },
          { key: 'store_phone', value: '081234567890' },
        ],
        adminToken
      );
      expect(saveRes.status).toBe(200);

      const allRes = await api.settings.list(adminToken);
      expect(allRes.status).toBe(200);
      const map = new Map(allRes.data.map((row) => [row.key, row.value]));
      expect(map.get('store_name')).toBe(storeName);
      expect(map.get('store_phone')).toBe('081234567890');
    });

    test('GET /api/settings/license reports active 3-day trial on fresh DB', async () => {
      const res = await api.settings.getLicense(adminToken);
      expect(res.status).toBe(200);
      expect(res.data).toMatchObject({
        isTrial: true,
      });
      expect(typeof res.data.trialDaysLeft).toBe('number');
      expect(res.data.trialDaysLeft).toBeGreaterThanOrEqual(1);
    });

    test('GET /api/settings/logs returns activity logs including login entries', async () => {
      const res = await api.settings.getLogs(adminToken);
      expect(res.status).toBe(200);
      expect(Array.isArray(res.data)).toBe(true);
      expect(res.data.length).toBeGreaterThan(0);
    });
  });

  test.describe('SuperAdmin Route Contract', () => {
    test('POST /api/super-auth/login with missing credentials returns 400', async () => {
      const res = await api.post('/api/super-auth/login', {});
      expect(res.status).toBe(400);
    });

    test('GET /api/super-admin/shops without token returns 401', async () => {
      const res = await api.get('/api/super-admin/shops');
      expect(res.status).toBe(401);
    });

    test('GET /api/super-admin/shops with tenant admin JWT returns 403', async () => {
      const res = await api.get('/api/super-admin/shops', adminToken);
      expect(res.status).toBe(403);
    });

    test('GET /api/super-admin/stats without token returns 401', async () => {
      const res = await api.get('/api/super-admin/stats');
      expect(res.status).toBe(401);
    });

    test('POST /api/super-admin/shops/1/activate without token returns 401', async () => {
      const res = await api.post('/api/super-admin/shops/1/activate', { plan: 'pro', durationMonths: 1 });
      expect(res.status).toBe(401);
    });
  });
});
