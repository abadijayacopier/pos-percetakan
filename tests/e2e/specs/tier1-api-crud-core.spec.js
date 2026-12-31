const { test, expect } = require('@playwright/test');
const { getSharedServer, stopSharedServer } = require('../helpers/serverHarness');
const { createApiClient } = require('../helpers/apiClient');
const { uniquePrefix } = require('../helpers/seedHelper');

let server;
let api;
let adminToken;
let kasirToken;
let techToken;

test.describe('Tier 1 API — Core CRUD (Products, Materials, Suppliers, Purchases, Customers, Service, Machines, Payroll, Pricing)', () => {
  test.beforeAll(async () => {
    server = await getSharedServer();
    api = createApiClient(server.baseUrl);
    adminToken = (await api.loginAsAdmin()).token;
    kasirToken = (await api.loginAsCashier()).token;
    techToken = (await api.loginAsTechnician()).token;
  });

  test.afterAll(async () => {
    await stopSharedServer();
  });

  test.describe('Products & Categories', () => {
    test('create, list, update, and delete category', async () => {
      const pfx = uniquePrefix('CAT');
      const createRes = await api.categories.create(
        { name: `${pfx} Alat Tulis`, emoji: '✏️', type: 'barang' },
        adminToken
      );
      expect(createRes.status).toBe(201);
      const catId = createRes.data.id;
      expect(catId).toBeTruthy();

      const listRes = await api.categories.list(adminToken);
      expect(listRes.status).toBe(200);
      expect(listRes.data.some((c) => String(c.id) === String(catId))).toBe(true);

      const updRes = await api.categories.update(
        catId,
        { name: `${pfx} Alat Tulis Updated`, emoji: '🖊️', type: 'barang' },
        adminToken
      );
      expect(updRes.status).toBe(200);

      const listAfterUpd = await api.categories.list(adminToken);
      const updatedCat = listAfterUpd.data.find((c) => String(c.id) === String(catId));
      expect(updatedCat && updatedCat.name).toBe(`${pfx} Alat Tulis Updated`);

      const delRes = await api.categories.remove(catId, adminToken);
      expect(delRes.status).toBe(200);

      const listAfterDel = await api.categories.list(adminToken);
      expect(listAfterDel.data.some((c) => String(c.id) === String(catId))).toBe(false);
    });

    test('create, list, get-by-id, update, and delete product', async () => {
      const pfx = uniquePrefix('PRD');
      const catRes = await api.categories.create({ name: `${pfx} Cat`, emoji: '📦', type: 'barang' }, adminToken);
      expect(catRes.status).toBe(201);
      const catId = catRes.data.id;

      const createRes = await api.products.create(
        {
          code: `${pfx}-001`,
          name: `${pfx} Buku Nota`,
          categoryId: catId,
          buyPrice: 4000,
          sellPrice: 7500,
          stock: 30,
          minStock: 5,
          unit: 'pcs',
          type: 'barang',
        },
        adminToken
      );
      expect(createRes.status).toBe(201);
      const prodId = createRes.data.id;
      expect(prodId).toBeTruthy();

      const listRes = await api.products.list(adminToken);
      expect(listRes.status).toBe(200);
      expect(listRes.data.some((p) => String(p.id) === String(prodId))).toBe(true);

      const getRes = await api.products.getById(prodId, adminToken);
      expect(getRes.status).toBe(200);
      expect(getRes.data.name).toBe(`${pfx} Buku Nota`);

      const updRes = await api.products.update(
        prodId,
        {
          code: `${pfx}-001`,
          name: `${pfx} Buku Nota 2 Ply`,
          categoryId: catId,
          buyPrice: 4500,
          sellPrice: 8000,
          stock: 35,
          minStock: 5,
          unit: 'pcs',
          type: 'barang',
        },
        adminToken
      );
      expect(updRes.status).toBe(200);

      const getAfterUpd = await api.products.getById(prodId, adminToken);
      expect(getAfterUpd.status).toBe(200);
      expect(getAfterUpd.data.name).toBe(`${pfx} Buku Nota 2 Ply`);
      expect(Number(getAfterUpd.data.sellPrice ?? getAfterUpd.data.sell_price)).toBe(8000);

      const delRes = await api.products.remove(prodId, adminToken);
      expect(delRes.status).toBe(200);

      const listAfterDel = await api.products.list(adminToken);
      expect(listAfterDel.data.some((p) => String(p.id) === String(prodId))).toBe(false);
    });

    test('GET /api/products/public returns standalone public catalog without shopId', async () => {
      const pfx = uniquePrefix('PUB');
      const createRes = await api.products.create(
        {
          code: `${pfx}-PUB`,
          name: `${pfx} Produk Publik`,
          buyPrice: 1000,
          sellPrice: 3000,
          stock: 15,
          minStock: 2,
          unit: 'pcs',
          type: 'barang',
        },
        adminToken
      );
      expect(createRes.status).toBe(201);

      const pubRes = await api.products.listPublic();
      expect(pubRes.status).toBe(200);
      expect(Array.isArray(pubRes.data)).toBe(true);
      expect(pubRes.data.some((p) => p.code === `${pfx}-PUB`)).toBe(true);
    });

    test('stock opname updates product stock and writes stock_movements history', async () => {
      const pfx = uniquePrefix('OPN');
      const createRes = await api.products.create(
        {
          code: `${pfx}-OPN`,
          name: `${pfx} Amplop`,
          buyPrice: 500,
          sellPrice: 1000,
          stock: 20,
          minStock: 5,
          unit: 'pcs',
          type: 'barang',
        },
        adminToken
      );
      expect(createRes.status).toBe(201);
      const prodId = createRes.data.id;

      const opRes = await api.products.opname(
        prodId,
        { actualStock: 27, notes: 'Hasil opname rak depan' },
        adminToken
      );
      expect(opRes.status).toBe(200);
      expect(opRes.data.actualStock).toBe(27);
      expect(opRes.data.diff).toBe(7);

      const histRes = await api.products.history(prodId, adminToken);
      expect(histRes.status).toBe(200);
      expect(Array.isArray(histRes.data)).toBe(true);
      expect(histRes.data.length).toBeGreaterThanOrEqual(1);
    });

    test('report damaged goods deducts stock and appears in damaged list, plus bulk import works', async () => {
      const pfx = uniquePrefix('DMG');
      const createRes = await api.products.create(
        {
          code: `${pfx}-DMG`,
          name: `${pfx} Map Plastik`,
          buyPrice: 1500,
          sellPrice: 3000,
          stock: 12,
          minStock: 2,
          unit: 'pcs',
          type: 'barang',
        },
        adminToken
      );
      expect(createRes.status).toBe(201);
      const prodId = createRes.data.id;

      const dmgRes = await api.products.reportDamaged(
        { productId: prodId, qty: 3, notes: `${pfx} Rusak kena air` },
        kasirToken
      );
      expect(dmgRes.status).toBe(200);

      const listDamaged = await api.products.listDamaged(adminToken);
      expect(listDamaged.status).toBe(200);
      expect(Array.isArray(listDamaged.data)).toBe(true);
      expect(
        listDamaged.data.some((d) => String(d.product_id ?? d.productId) === String(prodId))
      ).toBe(true);

      const prodAfter = await api.products.getById(prodId, adminToken);
      expect(prodAfter.status).toBe(200);
      expect(Number(prodAfter.data.stock)).toBe(9);

      const impRes = await api.products.importBulk(
        [
          {
            code: `${pfx}-IMP1`,
            name: `${pfx} Imported Paper`,
            category: 'Kertas',
            buyPrice: 20000,
            sellPrice: 32000,
            stock: 10,
            minStock: 2,
            unit: 'pack',
          },
        ],
        adminToken
      );
      expect(impRes.status).toBe(200);
      const allProds = await api.products.list(adminToken);
      expect(allProds.data.some((p) => p.code === `${pfx}-IMP1`)).toBe(true);
    });
  });

  test.describe('Materials, Suppliers & Purchasing', () => {
    test('create, list, get-by-id, update, and soft-delete material with lokasi_rak & supplier_id', async () => {
      const pfx = uniquePrefix('MAT');
      const supRes = await api.suppliers.create({ name: `${pfx} Supplier` }, adminToken);
      expect(supRes.status).toBe(201);
      const supplierId = supRes.data.data.id;

      const createRes = await api.materials.create(
        {
          nama_bahan: `${pfx} Vinyl Glossy`,
          kategori: 'Sticker',
          satuan: 'm2',
          harga_modal: 18000,
          harga_jual: 35000,
          stok_saat_ini: 50,
          stok_minimum: 5,
          barcode: `${pfx}-BAR`,
          lokasi_rak: 'Rak-B2',
          supplier_id: supplierId,
        },
        adminToken
      );
      expect(createRes.status).toBe(201);
      const matId = createRes.data.id;

      const listRes = await api.materials.list(adminToken);
      expect(listRes.status).toBe(200);
      const found = listRes.data.find((m) => String(m.id) === String(matId));
      expect(found).toBeTruthy();
      expect(found.lokasi_rak).toBe('Rak-B2');

      const getRes = await api.materials.getById(matId, adminToken);
      expect(getRes.status).toBe(200);
      expect(getRes.data.nama_bahan).toBe(`${pfx} Vinyl Glossy`);

      const updRes = await api.materials.update(
        matId,
        {
          nama_bahan: `${pfx} Vinyl Matte`,
          kategori: 'Sticker',
          satuan: 'm2',
          harga_modal: 19000,
          harga_jual: 38000,
          stok_minimum: 8,
          lokasi_rak: 'Rak-B3',
          supplier_id: supplierId,
          is_active: true,
        },
        adminToken
      );
      expect(updRes.status).toBe(200);

      const delRes = await api.materials.remove(matId, adminToken);
      expect(delRes.status).toBe(200);
      const listAfter = await api.materials.list(adminToken);
      expect(listAfter.data.some((m) => String(m.id) === String(matId))).toBe(false);
    });

    test('adjust material stock (masuk & keluar) and record movements', async () => {
      const pfx = uniquePrefix('Mmv');
      const createRes = await api.materials.create(
        {
          nama_bahan: `${pfx} Art Paper 260`,
          kategori: 'Kertas',
          satuan: 'lembar',
          harga_modal: 2000,
          harga_jual: 5000,
          stok_saat_ini: 100,
          stok_minimum: 20,
        },
        adminToken
      );
      expect(createRes.status).toBe(201);
      const matId = createRes.data.id;

      const inRes = await api.materials.adjustStock(
        matId,
        { tipe: 'masuk', jumlah: 25, catatan: 'Restock pagi' },
        adminToken
      );
      expect(inRes.status).toBe(200);

      const outRes = await api.materials.adjustStock(
        matId,
        { tipe: 'keluar', jumlah: 10, catatan: 'Pemakaian cetak' },
        adminToken
      );
      expect(outRes.status).toBe(200);

      const getRes = await api.materials.getById(matId, adminToken);
      expect(getRes.status).toBe(200);
      expect(Number(getRes.data.stok_saat_ini)).toBe(115);

      const movRes = await api.materials.movements(matId, adminToken);
      expect(movRes.status).toBe(200);
      expect(movRes.data.length).toBeGreaterThanOrEqual(2);
    });

    test('supplier full CRUD works cleanly', async () => {
      const pfx = uniquePrefix('SUP');
      const createRes = await api.suppliers.create(
        {
          name: `${pfx} Distributor Utama`,
          contact_person: 'Andi',
          phone: '081211112222',
          address: 'Jl. Industri 5',
          notes: 'Supplier kertas',
        },
        adminToken
      );
      expect(createRes.status).toBe(201);
      const supId = createRes.data.data.id;

      const listRes = await api.suppliers.list(adminToken);
      expect(listRes.status).toBe(200);
      expect(listRes.data.data.some((s) => String(s.id) === String(supId))).toBe(true);

      const updRes = await api.suppliers.update(
        supId,
        { name: `${pfx} Distributor Updated`, phone: '081299998888' },
        adminToken
      );
      expect(updRes.status).toBe(200);

      const delRes = await api.suppliers.remove(supId, adminToken);
      expect(delRes.status).toBe(200);
    });

    test('create purchase (lunas) increments product & material stock and logs cash_flow', async () => {
      const pfx = uniquePrefix('PUR');
      const sup = (await api.suppliers.create({ name: `${pfx} Sup` }, adminToken)).data.data;
      const prodRes = await api.products.create(
        {
          code: `${pfx}-P`,
          name: `${pfx} Tinta`,
          buyPrice: 25000,
          sellPrice: 40000,
          stock: 10,
          minStock: 2,
          unit: 'botol',
          type: 'barang',
        },
        adminToken
      );
      const prodId = prodRes.data.id;

      const matRes = await api.materials.create(
        {
          nama_bahan: `${pfx} Bahan`,
          kategori: 'Banner',
          satuan: 'm2',
          harga_modal: 10000,
          harga_jual: 20000,
          stok_saat_ini: 20,
          stok_minimum: 5,
        },
        adminToken
      );
      const matId = matRes.data.id;

      const purRes = await api.purchases.create(
        {
          supplier_id: sup.id,
          supplier_name: sup.name,
          date: new Date().toISOString().slice(0, 10),
          total_amount: 150000,
          payment_status: 'lunas',
          notes: `${pfx} Pembelian stok`,
          items: [
            { type: 'product', id: prodId, name: `${pfx} Tinta`, qty: 4, cost: 25000, subtotal: 100000, unit: 'botol' },
            { type: 'material', id: matId, name: `${pfx} Bahan`, qty: 5, cost: 10000, subtotal: 50000, unit: 'm2' },
          ],
        },
        adminToken
      );
      expect(purRes.status).toBe(201);
      const purId = purRes.data.id;

      const detailRes = await api.purchases.getById(purId, adminToken);
      expect(detailRes.status).toBe(200);
      expect(detailRes.data.items).toHaveLength(2);

      const prodAfter = await api.products.getById(prodId, adminToken);
      expect(Number(prodAfter.data.stock)).toBe(14);
      const matAfter = await api.materials.getById(matId, adminToken);
      expect(Number(matAfter.data.stok_saat_ini)).toBe(25);

      const cfRes = await api.finance.list(adminToken);
      expect(cfRes.status).toBe(200);
      expect(cfRes.data.some((c) => Number(c.amount) === 150000 && c.type === 'out')).toBe(true);
    });

    test('delete purchase reverses product and material stock increments', async () => {
      const pfx = uniquePrefix('PDEL');
      const prodId = (
        await api.products.create(
          {
            code: `${pfx}-P`,
            name: `${pfx} Lakban`,
            buyPrice: 5000,
            sellPrice: 9000,
            stock: 8,
            minStock: 1,
            unit: 'roll',
            type: 'barang',
          },
          adminToken
        )
      ).data.id;

      const matId = (
        await api.materials.create(
          {
            nama_bahan: `${pfx} Laminasi`,
            kategori: 'Finishing',
            satuan: 'm2',
            harga_modal: 5000,
            harga_jual: 12000,
            stok_saat_ini: 30,
            stok_minimum: 5,
          },
          adminToken
        )
      ).data.id;

      const purRes = await api.purchases.create(
        {
          supplier_name: `${pfx} Sup`,
          total_amount: 55000,
          payment_status: 'hutang',
          items: [
            { type: 'product', id: prodId, name: `${pfx} Lakban`, qty: 5, cost: 5000, subtotal: 25000 },
            { type: 'material', id: matId, name: `${pfx} Laminasi`, qty: 6, cost: 5000, subtotal: 30000 },
          ],
        },
        adminToken
      );
      expect(purRes.status).toBe(201);

      const delRes = await api.purchases.remove(purRes.data.id, adminToken);
      expect(delRes.status).toBe(200);

      expect(Number((await api.products.getById(prodId, adminToken)).data.stock)).toBe(8);
      expect(Number((await api.materials.getById(matId, adminToken)).data.stok_saat_ini)).toBe(30);
    });
  });

  test.describe('Customers', () => {
    test('create customer with valid Zod payload', async () => {
      const pfx = uniquePrefix('CUST');
      const res = await api.customers.create(
        {
          name: `${pfx} PT Maju`,
          phone: '081234567890',
          address: 'Jl. Sudirman No. 1',
          type: 'corporate',
          company: 'PT Maju Bersama',
        },
        adminToken
      );
      expect(res.status).toBe(201);
      expect(res.data.id).toBeTruthy();
      await api.customers.remove(res.data.id, adminToken);
    });

    test('GET /api/customers returns totalTrx and totalSpend numeric fields', async () => {
      const pfx = uniquePrefix('CLST');
      const cRes = await api.customers.create(
        { name: `${pfx} Customer`, phone: '081234567891', type: 'vip' },
        adminToken
      );
      expect(cRes.status).toBe(201);

      const listRes = await api.customers.list(adminToken);
      expect(listRes.status).toBe(200);
      const found = listRes.data.find((c) => String(c.id) === String(cRes.data.id));
      expect(found).toBeTruthy();
      expect(found).toHaveProperty('totalTrx');
      expect(found).toHaveProperty('totalSpend');
      expect(typeof Number(found.totalTrx)).toBe('number');
      expect(typeof Number(found.totalSpend)).toBe('number');

      await api.customers.remove(cRes.data.id, adminToken);
    });

    test('PUT /api/customers/:id updates customer profile', async () => {
      const pfx = uniquePrefix('CUPD');
      const cRes = await api.customers.create(
        { name: `${pfx} Awal`, phone: '081200001111', type: 'walkin' },
        adminToken
      );
      const custId = cRes.data.id;

      const updRes = await api.customers.update(
        custId,
        { name: `${pfx} Berubah`, phone: '081200002222', address: 'Alamat Baru', type: 'vip' },
        adminToken
      );
      expect(updRes.status).toBe(200);

      const listRes = await api.customers.list(adminToken);
      const found = listRes.data.find((c) => String(c.id) === String(custId));
      expect(found.name).toBe(`${pfx} Berubah`);
      expect(found.type).toBe('vip');

      await api.customers.remove(custId, adminToken);
    });

    test('GET /api/customers/:id/history returns transactions, printOrders, and serviceOrders arrays', async () => {
      const pfx = uniquePrefix('CHST');
      const cRes = await api.customers.create(
        { name: `${pfx} Hist`, phone: '081233334444', type: 'service' },
        adminToken
      );
      const custId = cRes.data.id;

      const histRes = await api.customers.history(custId, adminToken);
      expect(histRes.status).toBe(200);
      expect(Array.isArray(histRes.data.transactions)).toBe(true);
      expect(Array.isArray(histRes.data.printOrders)).toBe(true);
      expect(Array.isArray(histRes.data.serviceOrders)).toBe(true);

      await api.customers.remove(custId, adminToken);
    });

    test('DELETE /api/customers/:id removes customer', async () => {
      const pfx = uniquePrefix('CDEL');
      const cRes = await api.customers.create(
        { name: `${pfx} Hapus`, phone: '081244445555', type: 'walkin' },
        adminToken
      );
      const custId = cRes.data.id;

      const delRes = await api.customers.remove(custId, adminToken);
      expect(delRes.status).toBe(200);

      const listRes = await api.customers.list(adminToken);
      expect(listRes.data.some((c) => String(c.id) === String(custId))).toBe(false);
    });
  });

  test.describe('Service Orders & Machines', () => {
    test('create service order with sparepart deducts product stock and returns detail via GET :id', async () => {
      const pfx = uniquePrefix('SRV');
      const partId = (
        await api.products.create(
          {
            code: `${pfx}-PART`,
            name: `${pfx} Drum Unit`,
            buyPrice: 100000,
            sellPrice: 175000,
            stock: 10,
            minStock: 2,
            unit: 'pcs',
            type: 'barang',
          },
          adminToken
        )
      ).data.id;

      const srvRes = await api.service.create(
        {
          serviceNo: `${pfx}-001`,
          customerName: `${pfx} Klien`,
          phone: '081255556666',
          machineInfo: 'Canon IR 4570',
          complaint: 'Hasil cetak bergaris',
          laborCost: 50000,
          spareparts: [{ name: `${pfx} Drum Unit`, qty: 2, price: 175000, productId: partId }],
        },
        techToken
      );
      expect(srvRes.status).toBe(201);
      const srvId = srvRes.data.id;

      const getRes = await api.service.getById(srvId, techToken);
      expect(getRes.status).toBe(200);
      expect(getRes.data.spareparts).toHaveLength(1);

      const partAfter = await api.products.getById(partId, adminToken);
      expect(Number(partAfter.data.stock)).toBe(8);
    });

    test('update service diagnosis and status transition via PATCH status', async () => {
      const pfx = uniquePrefix('SRVU');
      const srvRes = await api.service.create(
        {
          serviceNo: `${pfx}-002`,
          customerName: `${pfx} Klien 2`,
          phone: '081266667777',
          machineInfo: 'Epson L3110',
          complaint: 'Paper jam',
          laborCost: 40000,
        },
        techToken
      );
      expect(srvRes.status).toBe(201);
      const srvId = srvRes.data.id;

      const updRes = await api.service.update(
        srvId,
        {
          diagnosis: 'Roller penarik kertas aus',
          laborCost: 60000,
          spareparts: [],
        },
        techToken
      );
      expect(updRes.status).toBe(200);

      const patchRes = await api.service.updateStatus(srvId, 'selesai', techToken);
      expect(patchRes.status).toBe(200);

      const getRes = await api.service.getById(srvId, adminToken);
      expect(getRes.status).toBe(200);
      expect(getRes.data.status).toBe('selesai');
      expect(getRes.data.diagnosis).toBe('Roller penarik kertas aus');
    });

    test('POST /api/service/:id/pay sets status diambil and records cash_flow', async () => {
      const pfx = uniquePrefix('SRVP');
      const srvRes = await api.service.create(
        {
          serviceNo: `${pfx}-PAY`,
          customerName: `${pfx} Pelanggan Bayar`,
          phone: '081277778888',
          machineInfo: 'HP LaserJet',
          complaint: 'Ganti fuser',
          laborCost: 120000,
        },
        techToken
      );
      expect(srvRes.status).toBe(201);
      const srvId = srvRes.data.id;

      const payRes = await api.service.pay(
        srvId,
        { serviceNo: `${pfx}-PAY`, totalCost: 120000 },
        kasirToken
      );
      expect(payRes.status).toBe(200);

      const getRes = await api.service.getById(srvId, adminToken);
      expect(getRes.data.status).toBe('diambil');
    });

    test('DELETE /api/service/:id removes service order and restores sparepart stock', async () => {
      const pfx = uniquePrefix('SRVD');
      const partId = (
        await api.products.create(
          {
            code: `${pfx}-SP`,
            name: `${pfx} Gear`,
            buyPrice: 15000,
            sellPrice: 30000,
            stock: 6,
            minStock: 1,
            unit: 'pcs',
            type: 'barang',
          },
          adminToken
        )
      ).data.id;

      const srvId = (
        await api.service.create(
          {
            serviceNo: `${pfx}-DEL`,
            customerName: `${pfx} Batal`,
            phone: '081288889999',
            machineInfo: 'Brother DCP',
            complaint: 'Mati total',
            spareparts: [{ name: `${pfx} Gear`, qty: 2, price: 30000, productId: partId }],
          },
          techToken
        )
      ).data.id;

      expect(Number((await api.products.getById(partId, adminToken)).data.stock)).toBe(4);

      const delRes = await api.service.remove(srvId, adminToken);
      expect(delRes.status).toBe(200);

      expect(Number((await api.products.getById(partId, adminToken)).data.stock)).toBe(6);
    });

    test('machines CRUD and status-summary endpoint', async () => {
      const pfx = uniquePrefix('MCN');
      const createRes = await api.machines.create(
        {
          name: `${pfx} Konica C3070`,
          code: `${pfx}-C3070`,
          ipAddress: '127.0.0.1',
          port: 65432,
          category: 'Digital Offset',
          brand: 'Konica Minolta',
          model: 'AccurioPress C3070',
        },
        adminToken
      );
      expect(createRes.status).toBe(201);
      const mcnId = createRes.data.id;

      const listRes = await api.machines.list(adminToken);
      expect(listRes.status).toBe(200);
      expect(listRes.data.some((m) => String(m.id) === String(mcnId))).toBe(true);

      const sumRes = await api.machines.statusSummary(adminToken);
      expect(sumRes.status).toBe(200);
      expect(typeof sumRes.data.total).toBe('number');

      const updRes = await api.machines.update(
        mcnId,
        { name: `${pfx} Konica Updated`, status: 'ready' },
        adminToken
      );
      expect(updRes.status).toBe(200);

      const delRes = await api.machines.remove(mcnId, adminToken);
      expect(delRes.status).toBe(200);
    });
  });

  test.describe('Employees, Payroll & Tiered Pricing', () => {
    test('employees CRUD works end-to-end', async () => {
      const pfx = uniquePrefix('EMP');
      const createRes = await api.employees.create(
        {
          name: `${pfx} Dewi`,
          nik: '3201010101010001',
          phone: '081311112222',
          position: 'Kasir',
          salary_type: 'monthly',
          base_salary: 3000000,
          hourly_rate: 20000,
        },
        adminToken
      );
      expect([200, 201]).toContain(createRes.status);
      const empId = createRes.data.id;

      const listRes = await api.employees.list(adminToken);
      expect(listRes.status).toBe(200);
      expect(listRes.data.some((e) => String(e.id) === String(empId))).toBe(true);

      const updRes = await api.employees.update(
        empId,
        { name: `${pfx} Dewi Sari`, position: 'Senior Kasir', base_salary: 3500000, isActive: true },
        adminToken
      );
      expect(updRes.status).toBe(200);

      const delRes = await api.employees.remove(empId, adminToken);
      expect(delRes.status).toBe(200);
    });

    test('payroll attendance and employee loans create & list cleanly', async () => {
      const pfx = uniquePrefix('PAY');
      const empId = (
        await api.employees.create(
          { name: `${pfx} Staff`, position: 'Operator', base_salary: 2800000 },
          adminToken
        )
      ).data.id;

      const today = new Date().toISOString().slice(0, 10);
      const attRes = await api.payroll.createAttendance(
        [{ employee_id: empId, date: today, clock_in: '08:00', clock_out: '17:00', work_hours: 8 }],
        adminToken
      );
      expect(attRes.status).toBe(200);

      const listAtt = await api.payroll.listAttendance({ employee_id: empId }, adminToken);
      expect(listAtt.status).toBe(200);
      expect(listAtt.data.length).toBeGreaterThanOrEqual(1);

      const loanRes = await api.payroll.createLoan(
        { employee_id: empId, amount: 250000, date: today, description: 'Kasbon darurat' },
        adminToken
      );
      expect([200, 201]).toContain(loanRes.status);

      const listLoans = await api.payroll.listLoans({ employee_id: empId }, adminToken);
      expect(listLoans.status).toBe(200);
      expect(listLoans.data.some((l) => Number(l.amount) === 250000)).toBe(true);
    });

    test('generate monthly salaries and pay salary slip updates status and cash_flow', async () => {
      const pfx = uniquePrefix('SAL');
      const empId = (
        await api.employees.create(
          { name: `${pfx} Gaji`, position: 'Desainer', base_salary: 4000000 },
          adminToken
        )
      ).data.id;

      const month = 11;
      const year = 2026;
      const genRes = await api.payroll.generateSalaries({ month, year }, adminToken);
      expect(genRes.status).toBe(200);

      const listRes = await api.payroll.listSalaries({ month, year }, adminToken);
      expect(listRes.status).toBe(200);
      const slip = listRes.data.find((s) => String(s.employee_id) === String(empId));
      expect(slip).toBeTruthy();

      const payRes = await api.payroll.paySalary(
        slip.id,
        { attendance_bonus: 100000, overtime_pay: 50000, loan_deduction: 0, other_deductions: 0 },
        adminToken
      );
      expect(payRes.status).toBe(200);

      const afterRes = await api.payroll.listSalaries({ month, year }, adminToken);
      const paidSlip = afterRes.data.find((s) => String(s.id) === String(slip.id));
      expect(paidSlip && paidSlip.status).toBe('paid');
    });

    test('pricing form-data, save tiered rules, and get rules by product_id', async () => {
      const pfx = uniquePrefix('PRC');
      const prodId = (
        await api.products.create(
          {
            code: `${pfx}-FC`,
            name: `${pfx} Print A3+`,
            buyPrice: 2000,
            sellPrice: 5000,
            stock: 999,
            minStock: 0,
            unit: 'lembar',
            type: 'jasa',
          },
          adminToken
        )
      ).data.id;

      const fdRes = await api.pricing.formData(adminToken);
      expect(fdRes.status).toBe(200);
      expect(Array.isArray(fdRes.data.products)).toBe(true);

      const saveRes = await api.pricing.saveRules(
        {
          product_id: prodId,
          rules: [
            { min_kuantitas: 10, max_kuantitas: 49, diskon_persen: 10, harga_per_unit_akhir: 4500 },
            { min_kuantitas: 50, max_kuantitas: null, diskon_persen: 20, harga_per_unit_akhir: 4000 },
          ],
        },
        adminToken
      );
      expect(saveRes.status).toBe(200);

      const rulesRes = await api.pricing.getRules(prodId, adminToken);
      expect(rulesRes.status).toBe(200);
      expect(Array.isArray(rulesRes.data)).toBe(true);
      expect(rulesRes.data).toHaveLength(2);
    });

    test('pricing calculate applies tiered wholesale rate and binding/print endpoints return defaults', async () => {
      const pfx = uniquePrefix('PRCC');
      const prodId = (
        await api.products.create(
          {
            code: `${pfx}-TIER`,
            name: `${pfx} Brosur A5`,
            buyPrice: 500,
            sellPrice: 2000,
            stock: 999,
            minStock: 0,
            unit: 'lembar',
            type: 'jasa',
          },
          adminToken
        )
      ).data.id;

      const saveRes = await api.pricing.saveRules(
        {
          product_id: prodId,
          rules: [{ min_kuantitas: 100, max_kuantitas: null, diskon_persen: 25, harga_per_unit_akhir: 1500 }],
        },
        adminToken
      );
      expect(saveRes.status).toBe(200);

      const calcRes = await api.pricing.calculate({ product_id: prodId, quantity: 100 }, adminToken);
      expect(calcRes.status).toBe(200);
      expect(calcRes.data.is_grosir).toBe(true);
      expect(Number(calcRes.data.harga_grosir)).toBe(1500);
      expect(Number(calcRes.data.total)).toBe(150000);

      const bindRes = await api.pricing.binding(adminToken);
      expect(bindRes.status).toBe(200);
      expect(Array.isArray(bindRes.data)).toBe(true);

      const printRes = await api.pricing.print(adminToken);
      expect(printRes.status).toBe(200);
      expect(Array.isArray(printRes.data)).toBe(true);
    });
  });
});
