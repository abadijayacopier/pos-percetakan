const fs = require('fs');
const path = require('path');
const request = require('supertest');
const { createTestApp } = require('./helpers/testApp');

describe('M1-B: Catalog, Inventory, Customers, Suppliers, Purchases & Pricing CRUD', () => {
    let ctx;
    const uploadedFilesToCleanup = [];

    beforeAll(async () => {
        ctx = await createTestApp();
    });

    afterAll(async () => {
        for (const relPath of uploadedFilesToCleanup) {
            if (!relPath) continue;
            const fullPath = path.join(__dirname, '..', 'public', relPath.replace(/^\/+/, ''));
            fs.rmSync(fullPath, { force: true });
        }
        if (ctx) {
            await ctx.teardown();
        }
    });

    describe('1. /api/products & /api/products/categories', () => {
        let catId;
        let unusedCatId;
        let productId;
        let jasaId;

        it('enforces auth and RBAC across products and categories endpoints', async () => {
            const unauth = await request(ctx.app).get('/api/products');
            expect(unauth.status).toBe(401);

            const opCreateProd = await request(ctx.app)
                .post('/api/products')
                .set(ctx.headers.operatorHeader())
                .send({ code: 'RBAC-1', name: 'Blocked' });
            expect(opCreateProd.status).toBe(403);

            const tekCreateCat = await request(ctx.app)
                .post('/api/products/categories')
                .set(ctx.headers.teknisiHeader())
                .send({ name: 'Blocked Cat' });
            expect(tekCreateCat.status).toBe(403);

            const kasirDel = await request(ctx.app)
                .delete('/api/products/non-existent')
                .set(ctx.headers.kasirHeader());
            expect(kasirDel.status).toBe(403);

            const kasirDelCat = await request(ctx.app)
                .delete('/api/products/categories/non-existent')
                .set(ctx.headers.kasirHeader());
            expect(kasirDelCat.status).toBe(403);

            const kasirImport = await request(ctx.app)
                .post('/api/products/import')
                .set(ctx.headers.kasirHeader())
                .send({ items: [{ name: 'Item 1' }] });
            expect(kasirImport.status).toBe(403);

            const tekOpname = await request(ctx.app)
                .post('/api/products/p-none/opname')
                .set(ctx.headers.teknisiHeader())
                .send({ actualStock: 5 });
            expect(tekOpname.status).toBe(403);

            const desDamaged = await request(ctx.app)
                .post('/api/products/report-damaged')
                .set(ctx.headers.designerHeader())
                .send({ productId: 'p-none', qty: 1 });
            expect(desDamaged.status).toBe(403);
        });

        it('performs full category CRUD with validation, 404, and 409 conflict when referenced', async () => {
            const badCat = await request(ctx.app)
                .post('/api/products/categories')
                .set(ctx.headers.kasirHeader())
                .send({ name: '   ' });
            expect(badCat.status).toBe(400);
            expect(badCat.body.error).toBe('Validasi gagal');

            const createCat = await request(ctx.app)
                .post('/api/products/categories')
                .set(ctx.headers.kasirHeader())
                .send({ name: 'ATK Kantor', type: 'barang', emoji: '📎' });
            expect(createCat.status).toBe(201);
            expect(createCat.body.id).toBeTruthy();
            expect(createCat.body.type).toBe('barang');
            catId = createCat.body.id;

            const createUnused = await request(ctx.app)
                .post('/api/products/categories')
                .set(ctx.headers.adminHeader())
                .send({ name: 'Kategori Sementara', type: 'jasa', emoji: '🖨️' });
            expect(createUnused.status).toBe(201);
            unusedCatId = createUnused.body.id;

            const listCats = await request(ctx.app)
                .get('/api/products/categories')
                .set(ctx.headers.operatorHeader());
            expect(listCats.status).toBe(200);
            expect(listCats.body.some((c) => c.id === catId && c.type === 'barang')).toBe(true);

            const updCat = await request(ctx.app)
                .put(`/api/products/categories/${catId}`)
                .set(ctx.headers.kasirHeader())
                .send({ name: 'ATK & Kertas', type: 'barang', emoji: '📄' });
            expect(updCat.status).toBe(200);

            const missingCatUpd = await request(ctx.app)
                .put('/api/products/categories/cat-missing-999')
                .set(ctx.headers.adminHeader())
                .send({ name: 'Missing', type: 'barang' });
            expect(missingCatUpd.status).toBe(404);

            const delUnused = await request(ctx.app)
                .delete(`/api/products/categories/${unusedCatId}`)
                .set(ctx.headers.adminHeader());
            expect(delUnused.status).toBe(200);

            const [catDb] = await ctx.db.query('SELECT id FROM categories WHERE id = ?', [unusedCatId]);
            expect(catDb).toHaveLength(0);

            const delAgain = await request(ctx.app)
                .delete(`/api/products/categories/${unusedCatId}`)
                .set(ctx.headers.adminHeader());
            expect(delAgain.status).toBe(404);
        });

        it('performs product CRUD (multipart & JSON), /public standalone, soft-delete, and 409 category guard', async () => {
            const invalidProd = await request(ctx.app)
                .post('/api/products')
                .set(ctx.headers.kasirHeader())
                .send({ code: '', name: '', buyPrice: '', sellPrice: -10 });
            expect(invalidProd.status).toBe(400);
            expect(invalidProd.body.error).toBe('Validasi gagal');

            const uploadDir = path.join(__dirname, '..', 'public', 'uploads', 'products');
            const filesBeforeInvalidUpload = fs.existsSync(uploadDir) ? fs.readdirSync(uploadDir) : [];
            const invalidMultipart = await request(ctx.app)
                .post('/api/products')
                .set(ctx.headers.kasirHeader())
                .field('code', 'PRD-FAIL-CLEANUP')
                .field('name', '')
                .attach('image', Buffer.from('should-be-deleted'), 'cleanup-test.png');
            expect(invalidMultipart.status).toBe(400);
            const filesAfterInvalidUpload = fs.existsSync(uploadDir) ? fs.readdirSync(uploadDir) : [];
            expect(filesAfterInvalidUpload).toEqual(filesBeforeInvalidUpload);

            const createMultipart = await request(ctx.app)
                .post('/api/products')
                .set(ctx.headers.kasirHeader())
                .field('code', 'PRD-KERTAS-A4')
                .field('name', 'Kertas A4 80gr')
                .field('categoryId', catId)
                .field('buyPrice', '42000')
                .field('sellPrice', '55000')
                .field('stock', '20')
                .field('minStock', '5')
                .field('unit', 'rim')
                .field('type', 'barang')
                .field('emoji', '📄')
                .attach('image', Buffer.from('fake-png-content'), 'kertas.png');
            expect(createMultipart.status).toBe(201);
            expect(createMultipart.body.id).toBeTruthy();
            expect(createMultipart.body.image).toMatch(/^\/uploads\/products\/product-/);
            productId = createMultipart.body.id;
            uploadedFilesToCleanup.push(createMultipart.body.image);

            // Duplicate code -> 409
            const dupProd = await request(ctx.app)
                .post('/api/products')
                .set(ctx.headers.adminHeader())
                .send({
                    code: 'PRD-KERTAS-A4',
                    name: 'Kertas Duplicate',
                    buyPrice: 1000,
                    sellPrice: 2000,
                    stock: 10,
                    unit: 'pcs'
                });
            expect(dupProd.status).toBe(409);

            // Jasa product defaults stock to 999999
            const createJasa = await request(ctx.app)
                .post('/api/products')
                .set(ctx.headers.adminHeader())
                .send({
                    code: 'SVC-CETAK-01',
                    name: 'Jasa Laminating A4',
                    categoryId: catId,
                    buyPrice: 500,
                    sellPrice: 3000,
                    stock: 0,
                    unit: 'lbr',
                    type: 'jasa'
                });
            expect(createJasa.status).toBe(201);
            jasaId = createJasa.body.id;

            // Zero-stock barang should be excluded from /public
            const createZeroBarang = await request(ctx.app)
                .post('/api/products')
                .set(ctx.headers.adminHeader())
                .send({
                    code: 'PRD-ZERO-01',
                    name: 'Pulpen Kosong',
                    buyPrice: 1000,
                    sellPrice: 2000,
                    stock: 0,
                    unit: 'pcs',
                    type: 'barang'
                });
            expect(createZeroBarang.status).toBe(201);

            // Category delete blocked while active products reference it -> 409
            const blockedCatDel = await request(ctx.app)
                .delete(`/api/products/categories/${catId}`)
                .set(ctx.headers.adminHeader());
            expect(blockedCatDel.status).toBe(409);

            // GET / & GET /:id
            const listRes = await request(ctx.app)
                .get('/api/products')
                .set(ctx.headers.operatorHeader());
            expect(listRes.status).toBe(200);
            expect(listRes.body.some((p) => p.id === productId)).toBe(true);

            const detailRes = await request(ctx.app)
                .get(`/api/products/${jasaId}`)
                .set(ctx.headers.operatorHeader());
            expect(detailRes.status).toBe(200);
            expect(detailRes.body.stock).toBe(999999);

            // GET /public without auth in standalone SQLite mode
            const publicRes = await request(ctx.app).get('/api/products/public');
            expect(publicRes.status).toBe(200);
            expect(publicRes.body.some((p) => p.id === productId)).toBe(true);
            expect(publicRes.body.some((p) => p.id === jasaId)).toBe(true);
            expect(publicRes.body.some((p) => p.id === createZeroBarang.body.id)).toBe(false);

            // PUT /:id preserves emoji when omitted and updates updated_at
            const updRes = await request(ctx.app)
                .put(`/api/products/${productId}`)
                .set(ctx.headers.kasirHeader())
                .send({
                    code: 'PRD-KERTAS-A4',
                    name: 'Kertas A4 80gr Premium',
                    categoryId: catId,
                    buyPrice: 43000,
                    sellPrice: 57000,
                    stock: 20,
                    minStock: 5,
                    unit: 'rim',
                    type: 'barang'
                });
            expect(updRes.status).toBe(200);

            const [afterUpdRows] = await ctx.db.query(
                'SELECT name, emoji, updated_at FROM products WHERE id = ?',
                [productId]
            );
            expect(afterUpdRows[0].name).toBe('Kertas A4 80gr Premium');
            expect(afterUpdRows[0].emoji).toBe('📄');
            expect(afterUpdRows[0].updated_at).toBeTruthy();

            const missingUpd = await request(ctx.app)
                .put('/api/products/prod-missing-999')
                .set(ctx.headers.adminHeader())
                .send({ code: 'X-1', name: 'Missing' });
            expect(missingUpd.status).toBe(404);

            // Code collision on PUT -> 409
            const collideUpd = await request(ctx.app)
                .put(`/api/products/${productId}`)
                .set(ctx.headers.adminHeader())
                .send({ code: 'SVC-CETAK-01', name: 'Collide' });
            expect(collideUpd.status).toBe(409);

            // Soft-delete zero-stock barang
            const delZero = await request(ctx.app)
                .delete(`/api/products/${createZeroBarang.body.id}`)
                .set(ctx.headers.adminHeader());
            expect(delZero.status).toBe(200);

            const [delDb] = await ctx.db.query(
                'SELECT is_deleted FROM products WHERE id = ?',
                [createZeroBarang.body.id]
            );
            expect(delDb[0].is_deleted).toBe(1);

            const getDeleted = await request(ctx.app)
                .get(`/api/products/${createZeroBarang.body.id}`)
                .set(ctx.headers.adminHeader());
            expect(getDeleted.status).toBe(404);

            const delAgain = await request(ctx.app)
                .delete(`/api/products/${createZeroBarang.body.id}`)
                .set(ctx.headers.adminHeader());
            expect(delAgain.status).toBe(404);
        });

        it('handles stock opname (/:id/opname & /stock-opname), history, damaged goods, and bulk import', async () => {
            // Opname invalid -> 400
            const badOpname = await request(ctx.app)
                .post(`/api/products/${productId}/opname`)
                .set(ctx.headers.operatorHeader())
                .send({ actualStock: -5 });
            expect(badOpname.status).toBe(400);

            const emptyOpname = await request(ctx.app)
                .post('/api/products/stock-opname')
                .set(ctx.headers.operatorHeader())
                .send({ productId, actualStock: '' });
            expect(emptyOpname.status).toBe(400);

            const missingOpname = await request(ctx.app)
                .post('/api/products/prod-missing/opname')
                .set(ctx.headers.adminHeader())
                .send({ actualStock: 10 });
            expect(missingOpname.status).toBe(404);

            // Valid opname via /:id/opname (20 -> 25)
            const opname1 = await request(ctx.app)
                .post(`/api/products/${productId}/opname`)
                .set(ctx.headers.operatorHeader())
                .send({ actualStock: 25, notes: 'Selisih hitung fisik' });
            expect(opname1.status).toBe(200);
            expect(opname1.body.diff).toBe(5);

            // Valid opname via /stock-opname alias (25 -> 18)
            const opname2 = await request(ctx.app)
                .post('/api/products/stock-opname')
                .set(ctx.headers.kasirHeader())
                .send({ productId, actualStock: 18, notes: 'Opname kedua' });
            expect(opname2.status).toBe(200);
            expect(opname2.body.diff).toBe(-7);

            const [prodAfterOpname] = await ctx.db.query('SELECT stock FROM products WHERE id = ?', [productId]);
            expect(prodAfterOpname[0].stock).toBe(18);

            // Report damaged
            const badDamaged = await request(ctx.app)
                .post('/api/products/report-damaged')
                .set(ctx.headers.kasirHeader())
                .send({ productId, qty: 0 });
            expect(badDamaged.status).toBe(400);

            const overDamaged = await request(ctx.app)
                .post('/api/products/report-damaged')
                .set(ctx.headers.kasirHeader())
                .send({ productId, qty: 999 });
            expect(overDamaged.status).toBe(409);

            const missingDamaged = await request(ctx.app)
                .post('/api/products/report-damaged')
                .set(ctx.headers.kasirHeader())
                .send({ productId: 'prod-missing', qty: 1 });
            expect(missingDamaged.status).toBe(404);

            const reportDamaged = await request(ctx.app)
                .post('/api/products/report-damaged')
                .set(ctx.headers.operatorHeader())
                .send({ productId, qty: '3', notes: 'Basah terkena hujan' });
            expect(reportDamaged.status).toBe(200);

            const [prodAfterDamaged] = await ctx.db.query('SELECT stock FROM products WHERE id = ?', [productId]);
            expect(prodAfterDamaged[0].stock).toBe(15);

            // History & Damaged listing
            const historyRes = await request(ctx.app)
                .get(`/api/products/${productId}/history`)
                .set(ctx.headers.adminHeader());
            expect(historyRes.status).toBe(200);
            expect(historyRes.body.length).toBeGreaterThanOrEqual(3);
            expect(historyRes.body[0].date).toBeTruthy();
            expect(historyRes.body[0].created_at).toBeTruthy();

            const damagedRes = await request(ctx.app)
                .get('/api/products/damaged')
                .set(ctx.headers.adminHeader());
            expect(damagedRes.status).toBe(200);
            const dmgItem = damagedRes.body.find((d) => d.product_id === productId);
            expect(dmgItem).toBeTruthy();
            expect(dmgItem.qty).toBe(3);
            expect(dmgItem.quantity).toBe(3);
            expect(dmgItem.notes).toBe('Basah terkena hujan');
            expect(dmgItem.note).toBe('Basah terkena hujan');
            expect(dmgItem.date).toBeTruthy();
            expect(dmgItem.createdAt).toBeTruthy();

            // Bulk import
            const badImport = await request(ctx.app)
                .post('/api/products/import')
                .set(ctx.headers.adminHeader())
                .send({ items: [] });
            expect(badImport.status).toBe(400);

            const importRes = await request(ctx.app)
                .post('/api/products/import')
                .set(ctx.headers.adminHeader())
                .send({
                    items: [
                        {
                            code: 'PRD-KERTAS-A4',
                            name: 'Kertas A4 80gr Imported',
                            category: 'ATK & Kertas',
                            buyPrice: 44000,
                            sellPrice: 58000,
                            stock: 30,
                            minStock: 5,
                            unit: 'rim'
                        },
                        {
                            code: 'IMP-NEW-01',
                            name: 'Map Plastik Folio',
                            category: 'Kategori Baru Import',
                            buyPrice: 2000,
                            sellPrice: 4000,
                            stock: 50,
                            minStock: 10,
                            unit: 'pcs'
                        }
                    ]
                });
            expect(importRes.status).toBe(200);

            const [importedRows] = await ctx.db.query(
                "SELECT code, name, stock, is_deleted FROM products WHERE code IN ('PRD-KERTAS-A4', 'IMP-NEW-01') ORDER BY code"
            );
            expect(importedRows).toHaveLength(2);
            expect(importedRows[0].name).toBe('Map Plastik Folio');
            expect(importedRows[1].stock).toBe(30);
        });
    });

    describe('2. /api/materials', () => {
        let supplierId;
        let materialId;

        beforeAll(async () => {
            const supRes = await request(ctx.app)
                .post('/api/suppliers')
                .set(ctx.headers.adminHeader())
                .send({ name: 'Supplier Bahan Utama' });
            supplierId = supRes.body.data.id;
        });

        it('enforces auth and RBAC on materials endpoints', async () => {
            const unauth = await request(ctx.app).get('/api/materials');
            expect(unauth.status).toBe(401);

            const kasirPost = await request(ctx.app)
                .post('/api/materials')
                .set(ctx.headers.kasirHeader())
                .send({ nama_bahan: 'Blocked', kategori: 'digital', satuan: 'm2' });
            expect(kasirPost.status).toBe(403);

            const kasirStok = await request(ctx.app)
                .post('/api/materials/m-none/stok')
                .set(ctx.headers.kasirHeader())
                .send({ tipe: 'masuk', jumlah: 5 });
            expect(kasirStok.status).toBe(403);

            const opDelete = await request(ctx.app)
                .delete('/api/materials/m-none')
                .set(ctx.headers.operatorHeader());
            expect(opDelete.status).toBe(403);
        });

        it('performs material CRUD, meta options, stock mutations with sqlGreatestZero, and soft-delete', async () => {
            const invalidMat = await request(ctx.app)
                .post('/api/materials')
                .set(ctx.headers.operatorHeader())
                .send({ nama_bahan: '   ', kategori: '', satuan: '' });
            expect(invalidMat.status).toBe(400);
            expect(invalidMat.body.error).toBe('Validasi gagal');

            const createMat = await request(ctx.app)
                .post('/api/materials')
                .set(ctx.headers.operatorHeader())
                .send({
                    nama_bahan: 'Flexi China 280gr',
                    kategori: 'banner_custom',
                    satuan: 'm2',
                    harga_modal: 12000,
                    harga_jual: 25000,
                    stok_saat_ini: 100,
                    stok_minimum: 20,
                    barcode: 'MAT-280-CH',
                    lokasi_rak: 'Rak A-01',
                    supplier_id: supplierId,
                    autoBarcode: true,
                    margin_persen: 108.33
                });
            expect(createMat.status).toBe(201);
            materialId = createMat.body.id;

            const [createdRow] = await ctx.db.query('SELECT * FROM materials WHERE id = ?', [materialId]);
            expect(createdRow[0].lokasi_rak).toBe('Rak A-01');
            expect(createdRow[0].supplier_id).toBe(supplierId);
            expect(createdRow[0].created_at).toBeTruthy();
            expect(createdRow[0].updated_at).toBeTruthy();

            const metaRes = await request(ctx.app)
                .get('/api/materials/meta/options')
                .set(ctx.headers.operatorHeader());
            expect(metaRes.status).toBe(200);
            expect(metaRes.body.kategori_bahan).toContain('digital');
            expect(metaRes.body.kategori_bahan).toContain('banner_custom');
            expect(metaRes.body.satuan_unit).toContain('m2');

            const listRes = await request(ctx.app)
                .get('/api/materials')
                .set(ctx.headers.kasirHeader());
            expect(listRes.status).toBe(200);
            const matInList = listRes.body.find((m) => m.id === materialId);
            expect(matInList).toBeTruthy();
            expect(matInList.updatedAt).toBeTruthy();
            expect(matInList.supplier_name).toBe('Supplier Bahan Utama');

            const detailRes = await request(ctx.app)
                .get(`/api/materials/${materialId}`)
                .set(ctx.headers.operatorHeader());
            expect(detailRes.status).toBe(200);
            expect(detailRes.body.lokasi_rak).toBe('Rak A-01');

            const missingDetail = await request(ctx.app)
                .get('/api/materials/mat-missing-999')
                .set(ctx.headers.operatorHeader());
            expect(missingDetail.status).toBe(404);

            // PUT preserves stok_saat_ini when omitted, accepts boolean is_active
            const updRes = await request(ctx.app)
                .put(`/api/materials/${materialId}`)
                .set(ctx.headers.operatorHeader())
                .send({
                    nama_bahan: 'Flexi China 280gr Matte',
                    kategori: 'banner_custom',
                    satuan: 'm2',
                    harga_modal: 12500,
                    harga_jual: 26000,
                    stok_minimum: 25,
                    lokasi_rak: 'Rak A-02',
                    supplier_id: supplierId,
                    is_active: true
                });
            expect(updRes.status).toBe(200);

            const [afterUpd] = await ctx.db.query('SELECT stok_saat_ini, lokasi_rak, is_active FROM materials WHERE id = ?', [materialId]);
            expect(afterUpd[0].stok_saat_ini).toBe(100);
            expect(afterUpd[0].lokasi_rak).toBe('Rak A-02');
            expect(afterUpd[0].is_active).toBe(1);

            const missingUpd = await request(ctx.app)
                .put('/api/materials/mat-missing-999')
                .set(ctx.headers.operatorHeader())
                .send({ nama_bahan: 'Missing', kategori: 'digital', satuan: 'm2' });
            expect(missingUpd.status).toBe(404);

            // Stock mutations
            const badStok = await request(ctx.app)
                .post(`/api/materials/${materialId}/stok`)
                .set(ctx.headers.operatorHeader())
                .send({ tipe: 'masuk', jumlah: 0 });
            expect(badStok.status).toBe(400);

            const badTipe = await request(ctx.app)
                .post(`/api/materials/${materialId}/stok`)
                .set(ctx.headers.operatorHeader())
                .send({ tipe: 'hilang', jumlah: 5 });
            expect(badTipe.status).toBe(400);

            const missingStok = await request(ctx.app)
                .post('/api/materials/mat-missing-999/stok')
                .set(ctx.headers.operatorHeader())
                .send({ tipe: 'masuk', jumlah: 10 });
            expect(missingStok.status).toBe(404);

            // Ensure no orphan material_movements created for missing material
            const [orphanMovs] = await ctx.db.query(
                'SELECT id FROM material_movements WHERE material_id = ?',
                ['mat-missing-999']
            );
            expect(orphanMovs).toHaveLength(0);

            const stokIn = await request(ctx.app)
                .post(`/api/materials/${materialId}/stok`)
                .set(ctx.headers.operatorHeader())
                .send({ tipe: 'masuk', jumlah: 20, catatan: 'Tambah gulungan' });
            expect(stokIn.status).toBe(200);

            // Keluar more than current stock (120) -> clamped at 0 via sqlGreatestZero
            const stokOutClamp = await request(ctx.app)
                .post(`/api/materials/${materialId}/stok`)
                .set(ctx.headers.operatorHeader())
                .send({ tipe: 'keluar', jumlah: 500, catatan: 'Cetak banner besar' });
            expect(stokOutClamp.status).toBe(200);

            const [clampedRow] = await ctx.db.query('SELECT stok_saat_ini FROM materials WHERE id = ?', [materialId]);
            expect(clampedRow[0].stok_saat_ini).toBe(0);

            const stokAdjust = await request(ctx.app)
                .post(`/api/materials/${materialId}/stok`)
                .set(ctx.headers.adminHeader())
                .send({ tipe: 'penyesuaian', jumlah: 45, catatan: 'Hitung ulang fisik' });
            expect(stokAdjust.status).toBe(200);

            const movsRes = await request(ctx.app)
                .get(`/api/materials/${materialId}/movements`)
                .set(ctx.headers.adminHeader());
            expect(movsRes.status).toBe(200);
            expect(movsRes.body).toHaveLength(3);
            expect(movsRes.body[0].tipe).toBe('penyesuaian');
            expect(movsRes.body[0].tanggal).toBeTruthy();
            expect(movsRes.body[0].created_at).toBeTruthy();

            // Soft-delete
            const delMat = await request(ctx.app)
                .delete(`/api/materials/${materialId}`)
                .set(ctx.headers.adminHeader());
            expect(delMat.status).toBe(200);

            const [delRow] = await ctx.db.query('SELECT is_active FROM materials WHERE id = ?', [materialId]);
            expect(delRow[0].is_active).toBe(0);

            const afterDelList = await request(ctx.app)
                .get('/api/materials')
                .set(ctx.headers.adminHeader());
            expect(afterDelList.body.some((m) => m.id === materialId)).toBe(false);

            const delAgain = await request(ctx.app)
                .delete(`/api/materials/${materialId}`)
                .set(ctx.headers.adminHeader());
            expect(delAgain.status).toBe(404);
        });
    });

    describe('3. /api/customers', () => {
        let custId;

        it('enforces auth and RBAC on customers endpoints', async () => {
            const unauth = await request(ctx.app).get('/api/customers');
            expect(unauth.status).toBe(401);

            const opPost = await request(ctx.app)
                .post('/api/customers')
                .set(ctx.headers.operatorHeader())
                .send({ name: 'Operator Blocked' });
            expect(opPost.status).toBe(403);

            const tekPut = await request(ctx.app)
                .put('/api/customers/c-none')
                .set(ctx.headers.teknisiHeader())
                .send({ name: 'Teknisi Blocked' });
            expect(tekPut.status).toBe(403);

            const kasirDel = await request(ctx.app)
                .delete('/api/customers/c-none')
                .set(ctx.headers.kasirHeader());
            expect(kasirDel.status).toBe(403);
        });

        it('validates payloads with Zod v4 and handles CRUD + cross-dialect stats aggregation', async () => {
            const badShort = await request(ctx.app)
                .post('/api/customers')
                .set(ctx.headers.kasirHeader())
                .send({ name: '  A  ', phone: 'abc', type: 'gold' });
            expect(badShort.status).toBe(400);
            expect(badShort.body.error).toBe('Validasi gagal');
            expect(Array.isArray(badShort.body.details)).toBe(true);

            // Rapid consecutive creates with null/empty optional fields
            const [c1, c2] = await Promise.all([
                request(ctx.app)
                    .post('/api/customers')
                    .set(ctx.headers.kasirHeader())
                    .send({ name: '  PT Maju Jaya  ', phone: null, address: null, type: 'corporate', company: 'PT Maju Jaya' }),
                request(ctx.app)
                    .post('/api/customers')
                    .set(ctx.headers.kasirHeader())
                    .send({ name: 'Budi Santoso', phone: '081234567890', address: 'Jl. Merdeka 10', type: 'vip', company: '' })
            ]);
            expect(c1.status).toBe(201);
            expect(c2.status).toBe(201);
            expect(c1.body.id).not.toBe(c2.body.id);
            custId = c1.body.id;

            // Seed transactions, service_orders, print_orders for aggregation check
            await ctx.db.query(
                `INSERT INTO transactions (id, invoice_no, date, customer_id, customer_name, subtotal, total, paid, status)
                 VALUES ('trx-cust-1', 'INV-C1', '2026-12-01 10:00:00', ?, 'PT Maju Jaya', 150000, 150000, 150000, 'paid')`,
                [custId]
            );
            await ctx.db.query(
                `INSERT INTO service_orders (service_no, customer_id, customer_name, total_cost, status)
                 VALUES ('SRV-C1', ?, 'PT Maju Jaya', 75000, 'Selesai')`,
                [custId]
            );
            await ctx.db.query(
                `INSERT INTO print_orders (id, order_no, customer_id, customer_name, total_price, status)
                 VALUES ('po-cust-1', 'PO-C1', ?, 'PT Maju Jaya', 25000, 'selesai')`,
                [custId]
            );

            const listRes = await request(ctx.app)
                .get('/api/customers')
                .set(ctx.headers.kasirHeader());
            expect(listRes.status).toBe(200);
            const row = listRes.body.find((c) => c.id === custId);
            expect(row).toBeTruthy();
            expect(row.name).toBe('PT Maju Jaya');
            expect(Number(row.totalTrx)).toBe(3);
            expect(Number(row.totalSpend)).toBe(250000);

            const historyRes = await request(ctx.app)
                .get(`/api/customers/${custId}/history`)
                .set(ctx.headers.kasirHeader());
            expect(historyRes.status).toBe(200);
            expect(historyRes.body.transactions).toHaveLength(1);
            expect(historyRes.body.serviceOrders).toHaveLength(1);
            expect(historyRes.body.printOrders).toHaveLength(1);

            const missingHistory = await request(ctx.app)
                .get('/api/customers/c-missing-999/history')
                .set(ctx.headers.kasirHeader());
            expect(missingHistory.status).toBe(404);

            const updRes = await request(ctx.app)
                .put(`/api/customers/${custId}`)
                .set(ctx.headers.kasirHeader())
                .send({ name: 'PT Maju Jaya Abadi', phone: '081298765432', address: 'Jakarta', type: 'corporate', company: 'Maju Group' });
            expect(updRes.status).toBe(200);

            const missingPut = await request(ctx.app)
                .put('/api/customers/c-missing-999')
                .set(ctx.headers.adminHeader())
                .send({ name: 'Ghost Customer', type: 'walkin' });
            expect(missingPut.status).toBe(404);

            const delRes = await request(ctx.app)
                .delete(`/api/customers/${c2.body.id}`)
                .set(ctx.headers.adminHeader());
            expect(delRes.status).toBe(200);

            const [afterDel] = await ctx.db.query('SELECT id FROM customers WHERE id = ?', [c2.body.id]);
            expect(afterDel).toHaveLength(0);

            const delMissing = await request(ctx.app)
                .delete(`/api/customers/${c2.body.id}`)
                .set(ctx.headers.adminHeader());
            expect(delMissing.status).toBe(404);
        });
    });

    describe('4. /api/suppliers', () => {
        let supId;
        let refMatId;

        it('enforces auth, RBAC, Zod validation, and 409 delete-safety against materials/purchases', async () => {
            const unauth = await request(ctx.app).get('/api/suppliers');
            expect(unauth.status).toBe(401);

            const tekGet = await request(ctx.app)
                .get('/api/suppliers')
                .set(ctx.headers.teknisiHeader());
            expect(tekGet.status).toBe(403);

            const desPost = await request(ctx.app)
                .post('/api/suppliers')
                .set(ctx.headers.designerHeader())
                .send({ name: 'Blocked Supplier' });
            expect(desPost.status).toBe(403);

            const kasirDel = await request(ctx.app)
                .delete('/api/suppliers/sup-none')
                .set(ctx.headers.kasirHeader());
            expect(kasirDel.status).toBe(403);

            // Zod validation
            const badSup = await request(ctx.app)
                .post('/api/suppliers')
                .set(ctx.headers.kasirHeader())
                .send({ name: '  ', phone: 'not-a-phone' });
            expect(badSup.status).toBe(400);
            expect(badSup.body.error).toBe('Validasi gagal');

            // Minimal { name } by operator (MaterialFormPage contract)
            const minimalSup = await request(ctx.app)
                .post('/api/suppliers')
                .set(ctx.headers.operatorHeader())
                .send({ name: 'Toko Tinta Express' });
            expect(minimalSup.status).toBe(201);
            expect(minimalSup.body.status).toBe('success');
            expect(minimalSup.body.data.id).toBeTruthy();

            // Full payload by kasir (SuppliersPage contract)
            const fullSup = await request(ctx.app)
                .post('/api/suppliers')
                .set(ctx.headers.kasirHeader())
                .send({
                    name: 'CV Kertas Nusantara',
                    contact_person: 'Andi',
                    phone: '081355566677',
                    address: 'Jl. Industri 5',
                    notes: 'Kirim tiap Senin'
                });
            expect(fullSup.status).toBe(201);
            supId = fullSup.body.data.id;

            const listSup = await request(ctx.app)
                .get('/api/suppliers')
                .set(ctx.headers.operatorHeader());
            expect(listSup.status).toBe(200);
            expect(listSup.body.status).toBe('success');
            expect(listSup.body.data.some((s) => s.id === supId)).toBe(true);

            const updSup = await request(ctx.app)
                .put(`/api/suppliers/${supId}`)
                .set(ctx.headers.kasirHeader())
                .send({ name: 'CV Kertas Nusantara Jaya', phone: '081355566688' });
            expect(updSup.status).toBe(200);

            const missingPut = await request(ctx.app)
                .put('/api/suppliers/sup-missing-999')
                .set(ctx.headers.adminHeader())
                .send({ name: 'Ghost Supplier' });
            expect(missingPut.status).toBe(404);

            // Reference supplier in materials -> DELETE must return 409
            const matRes = await request(ctx.app)
                .post('/api/materials')
                .set(ctx.headers.operatorHeader())
                .send({
                    nama_bahan: 'Art Carton 260gr',
                    kategori: 'offset',
                    satuan: 'lembar',
                    supplier_id: supId
                });
            expect(matRes.status).toBe(201);
            refMatId = matRes.body.id;

            const blockedDel = await request(ctx.app)
                .delete(`/api/suppliers/${supId}`)
                .set(ctx.headers.adminHeader());
            expect(blockedDel.status).toBe(409);

            const [stillExists] = await ctx.db.query('SELECT id FROM suppliers WHERE id = ?', [supId]);
            expect(stillExists).toHaveLength(1);

            // Unlink material, then reference supplier in purchases -> DELETE must still return 409
            await ctx.db.query('UPDATE materials SET supplier_id = NULL WHERE id = ?', [refMatId]);
            await ctx.db.query(
                `INSERT INTO purchases (id, invoice_no, supplier_id, supplier_name, date, total_amount, payment_status)
                 VALUES ('pur-sup-ref', 'INV-SUP-REF', ?, 'CV Kertas Nusantara Jaya', '2026-12-01 10:00:00', 10000, 'lunas')`,
                [supId]
            );

            const blockedByPurchase = await request(ctx.app)
                .delete(`/api/suppliers/${supId}`)
                .set(ctx.headers.adminHeader());
            expect(blockedByPurchase.status).toBe(409);

            // Remove purchase reference -> DELETE succeeds with 200
            await ctx.db.query('DELETE FROM purchases WHERE id = ?', ['pur-sup-ref']);

            const delOk = await request(ctx.app)
                .delete(`/api/suppliers/${supId}`)
                .set(ctx.headers.adminHeader());
            expect(delOk.status).toBe(200);

            const delMissing = await request(ctx.app)
                .delete(`/api/suppliers/${supId}`)
                .set(ctx.headers.adminHeader());
            expect(delMissing.status).toBe(404);
        });
    });

    describe('5. /api/purchases', () => {
        let supId;
        let prodId;
        let matId;
        let lunasPurchaseId;
        let hutangPurchaseId;

        beforeAll(async () => {
            const supRes = await request(ctx.app)
                .post('/api/suppliers')
                .set(ctx.headers.adminHeader())
                .send({ name: 'PT Grosir Stok' });
            supId = supRes.body.data.id;

            const prodRes = await request(ctx.app)
                .post('/api/products')
                .set(ctx.headers.adminHeader())
                .send({
                    code: 'PUR-PROD-01',
                    name: 'Tinta Epson 003 Hitam',
                    buyPrice: 70000,
                    sellPrice: 95000,
                    stock: 5,
                    minStock: 2,
                    unit: 'botol'
                });
            prodId = prodRes.body.id;

            const matRes = await request(ctx.app)
                .post('/api/materials')
                .set(ctx.headers.adminHeader())
                .send({
                    nama_bahan: 'Stiker Vinyl Glossy',
                    kategori: 'digital',
                    satuan: 'roll',
                    harga_modal: 300000,
                    harga_jual: 500000,
                    stok_saat_ini: 2,
                    stok_minimum: 1
                });
            matId = matRes.body.id;
        });

        it('enforces auth, RBAC, and returns 400 (never 500) on invalid purchase payloads', async () => {
            const unauth = await request(ctx.app).get('/api/purchases');
            expect(unauth.status).toBe(401);

            const opPost = await request(ctx.app)
                .post('/api/purchases')
                .set(ctx.headers.operatorHeader())
                .send({ total_amount: 1000, items: [] });
            expect(opPost.status).toBe(403);

            const kasirDel = await request(ctx.app)
                .delete('/api/purchases/pur-none')
                .set(ctx.headers.kasirHeader());
            expect(kasirDel.status).toBe(403);

            const invalidPayloads = [
                { total_amount: 1000, items: [] },
                { total_amount: -50, items: [{ type: 'product', id: prodId, name: 'X', qty: 1, cost: 10, subtotal: 10 }] },
                { total_amount: 100, items: [{ type: 'product', id: prodId, name: 'X', qty: 0, cost: 10, subtotal: 0 }] },
                { total_amount: 100, payment_status: 'cicil', items: [{ type: 'product', id: prodId, name: 'X', qty: 1, cost: 10, subtotal: 10 }] },
                { total_amount: 100, items: [{ type: 'service', id: prodId, name: 'X', qty: 1, cost: 10, subtotal: 10 }] }
            ];

            for (const payload of invalidPayloads) {
                const res = await request(ctx.app)
                    .post('/api/purchases')
                    .set(ctx.headers.kasirHeader())
                    .send(payload);
                expect(res.status).toBe(400);
                expect(res.body.error).toBe('Validasi gagal');
                expect(Array.isArray(res.body.details)).toBe(true);
            }
        });

        it('rolls back atomically on missing supplier/product/material (404)', async () => {
            const [beforePurchases] = await ctx.db.query('SELECT COUNT(*) AS cnt FROM purchases');
            const [beforeCashFlow] = await ctx.db.query('SELECT COUNT(*) AS cnt FROM cash_flow');

            const bogusSupplier = await request(ctx.app)
                .post('/api/purchases')
                .set(ctx.headers.kasirHeader())
                .send({
                    supplier_id: 'sup-does-not-exist',
                    total_amount: 75000,
                    items: [{ type: 'product', id: prodId, name: 'Tinta', qty: 1, cost: 75000, subtotal: 75000 }]
                });
            expect(bogusSupplier.status).toBe(404);

            const bogusProduct = await request(ctx.app)
                .post('/api/purchases')
                .set(ctx.headers.kasirHeader())
                .send({
                    supplier_id: supId,
                    total_amount: 375000,
                    items: [
                        { type: 'material', id: matId, name: 'Stiker', qty: 1, cost: 300000, subtotal: 300000, unit: 'roll' },
                        { type: 'product', id: 'prod-missing-999', name: 'Ghost', qty: 1, cost: 75000, subtotal: 75000 }
                    ]
                });
            expect(bogusProduct.status).toBe(404);

            const [afterPurchases] = await ctx.db.query('SELECT COUNT(*) AS cnt FROM purchases');
            const [afterCashFlow] = await ctx.db.query('SELECT COUNT(*) AS cnt FROM cash_flow');
            const [matCheck] = await ctx.db.query('SELECT stok_saat_ini FROM materials WHERE id = ?', [matId]);
            expect(afterPurchases[0].cnt).toBe(beforePurchases[0].cnt);
            expect(afterCashFlow[0].cnt).toBe(beforeCashFlow[0].cnt);
            expect(matCheck[0].stok_saat_ini).toBe(2);
        });

        it('creates lunas & hutang purchases, persists movements & cash_flow, and deletes safely with sqlGreatestZero', async () => {
            // Concurrent create (lunas with omitted date + extra UI keys, and hutang)
            const [lunasRes, hutangRes] = await Promise.all([
                request(ctx.app)
                    .post('/api/purchases')
                    .set(ctx.headers.kasirHeader())
                    .send({
                        supplier_id: supId,
                        supplier_name: 'PT Grosir Stok',
                        total_amount: 1040000,
                        payment_status: 'lunas',
                        notes: 'Restock bulanan',
                        items: [
                            { type: 'product', id: prodId, name: 'Tinta Epson 003 Hitam', qty: 5, cost: 72000, subtotal: 360000, unit: 'botol', stock: 5, minStock: 2 },
                            { type: 'material', id: matId, name: 'Stiker Vinyl Glossy', qty: 2, cost: 340000, subtotal: 680000, unit: 'roll' }
                        ]
                    }),
                request(ctx.app)
                    .post('/api/purchases')
                    .set(ctx.headers.adminHeader())
                    .send({
                        supplier_id: '',
                        date: '2026-12-01',
                        total_amount: 144000,
                        payment_status: 'hutang',
                        items: [
                            { type: 'product', id: prodId, name: 'Tinta Epson 003 Hitam', qty: 2, cost: 72000, subtotal: 144000, unit: 'botol' }
                        ]
                    })
            ]);

            expect(lunasRes.status).toBe(201);
            expect(hutangRes.status).toBe(201);
            expect(lunasRes.body.id).not.toBe(hutangRes.body.id);
            lunasPurchaseId = lunasRes.body.id;
            hutangPurchaseId = hutangRes.body.id;

            // Verify stock & cost updates (5 + 5 + 2 = 12 products; 2 + 2 = 4 materials)
            const [prodRow] = await ctx.db.query('SELECT stock, buy_price FROM products WHERE id = ?', [prodId]);
            expect(prodRow[0].stock).toBe(12);
            expect(prodRow[0].buy_price).toBe(72000);

            const [matRow] = await ctx.db.query('SELECT stok_saat_ini, harga_modal FROM materials WHERE id = ?', [matId]);
            expect(matRow[0].stok_saat_ini).toBe(4);
            expect(matRow[0].harga_modal).toBe(340000);

            // Verify cash_flow exists only for lunas
            const [cfLunas] = await ctx.db.query('SELECT * FROM cash_flow WHERE reference_id = ?', [lunasPurchaseId]);
            expect(cfLunas).toHaveLength(1);
            expect(cfLunas[0].type).toBe('out');
            expect(cfLunas[0].amount).toBe(1040000);

            const [cfHutang] = await ctx.db.query('SELECT * FROM cash_flow WHERE reference_id = ?', [hutangPurchaseId]);
            expect(cfHutang).toHaveLength(0);

            // Verify GET / & GET /:id
            const listRes = await request(ctx.app)
                .get('/api/purchases')
                .set(ctx.headers.kasirHeader());
            expect(listRes.status).toBe(200);
            expect(listRes.body.some((p) => p.id === lunasPurchaseId)).toBe(true);

            const detailRes = await request(ctx.app)
                .get(`/api/purchases/${lunasPurchaseId}`)
                .set(ctx.headers.kasirHeader());
            expect(detailRes.status).toBe(200);
            expect(detailRes.body.items).toHaveLength(2);

            const missingDetail = await request(ctx.app)
                .get('/api/purchases/PURC-MISSING')
                .set(ctx.headers.kasirHeader());
            expect(missingDetail.status).toBe(404);

            // Reduce stock below purchased qty to test sqlGreatestZero floor at 0 on DELETE
            await ctx.db.query('UPDATE products SET stock = 2 WHERE id = ?', [prodId]);
            await ctx.db.query('UPDATE materials SET stok_saat_ini = 1 WHERE id = ?', [matId]);

            const delRes = await request(ctx.app)
                .delete(`/api/purchases/${lunasPurchaseId}`)
                .set(ctx.headers.adminHeader());
            expect(delRes.status).toBe(200);

            const [prodClamped] = await ctx.db.query('SELECT stock FROM products WHERE id = ?', [prodId]);
            const [matClamped] = await ctx.db.query('SELECT stok_saat_ini FROM materials WHERE id = ?', [matId]);
            expect(prodClamped[0].stock).toBe(0);
            expect(matClamped[0].stok_saat_ini).toBe(0);

            const [cfAfterDel] = await ctx.db.query('SELECT id FROM cash_flow WHERE reference_id = ?', [lunasPurchaseId]);
            const [piAfterDel] = await ctx.db.query('SELECT id FROM purchase_items WHERE purchase_id = ?', [lunasPurchaseId]);
            expect(cfAfterDel).toHaveLength(0);
            expect(piAfterDel).toHaveLength(0);

            const delMissing = await request(ctx.app)
                .delete(`/api/purchases/${lunasPurchaseId}`)
                .set(ctx.headers.adminHeader());
            expect(delMissing.status).toBe(404);
        });
    });

    describe('6. /api/pricing', () => {
        let pricingProdId;
        let jilidCatId;
        let jilidProdId;

        beforeAll(async () => {
            const catRes = await request(ctx.app)
                .post('/api/products/categories')
                .set(ctx.headers.adminHeader())
                .send({ name: 'Jilid & Finishing', type: 'jasa', emoji: '📚' });
            jilidCatId = catRes.body.id;

            const prodRes = await request(ctx.app)
                .post('/api/products')
                .set(ctx.headers.adminHeader())
                .send({
                    code: 'PRC-FLYER-A5',
                    name: 'Cetak Flyer A5',
                    buyPrice: 200,
                    sellPrice: 1000,
                    stock: 500,
                    unit: 'lbr'
                });
            pricingProdId = prodRes.body.id;

            const jilidRes = await request(ctx.app)
                .post('/api/products')
                .set(ctx.headers.adminHeader())
                .send({
                    code: 'JLD-HARD-01',
                    name: 'Jilid Hardcover',
                    categoryId: jilidCatId,
                    buyPrice: 10000,
                    sellPrice: 25000,
                    stock: 100,
                    type: 'jasa',
                    unit: 'buku'
                });
            jilidProdId = jilidRes.body.id;
        });

        it('enforces auth/RBAC, saves tiered rules via buildBulkInsert, logs audit, calculates tiers, and serves /public/all', async () => {
            const unauth = await request(ctx.app).get('/api/pricing/form-data');
            expect(unauth.status).toBe(401);

            const kasirSave = await request(ctx.app)
                .post('/api/pricing/rules')
                .set(ctx.headers.kasirHeader())
                .send({ product_id: pricingProdId, rules: [] });
            expect(kasirSave.status).toBe(403);

            // Invalid rules payload -> 400
            const badRules = await request(ctx.app)
                .post('/api/pricing/rules')
                .set(ctx.headers.adminHeader())
                .send({
                    product_id: pricingProdId,
                    rules: [{ min_kuantitas: 50, max_kuantitas: 10, diskon_persen: 10, harga_per_unit_akhir: 900 }]
                });
            expect(badRules.status).toBe(400);
            expect(badRules.body.error).toBe('Validasi gagal');

            const missingProdSave = await request(ctx.app)
                .post('/api/pricing/rules')
                .set(ctx.headers.adminHeader())
                .send({
                    product_id: 'prod-missing-999',
                    rules: [{ min_kuantitas: 10, max_kuantitas: null, diskon_persen: 10, harga_per_unit_akhir: 900 }]
                });
            expect(missingProdSave.status).toBe(404);

            // Save 2 tiers via buildBulkInsert
            const saveCreate = await request(ctx.app)
                .post('/api/pricing/rules')
                .set(ctx.headers.adminHeader())
                .send({
                    product_id: pricingProdId,
                    rules: [
                        { min_kuantitas: 10, max_kuantitas: 49, diskon_persen: 10, harga_per_unit_akhir: 900 },
                        { min_kuantitas: 50, max_kuantitas: null, diskon_persen: 20, harga_per_unit_akhir: 800 }
                    ]
                });
            expect(saveCreate.status).toBe(200);
            expect(saveCreate.body.success).toBe(true);

            const rulesRes = await request(ctx.app)
                .get(`/api/pricing/rules/${pricingProdId}`)
                .set(ctx.headers.kasirHeader());
            expect(rulesRes.status).toBe(200);
            expect(rulesRes.body).toHaveLength(2);
            expect(rulesRes.body[0].urutan_tier).toBe(1);
            expect(rulesRes.body[1].urutan_tier).toBe(2);

            // Calculate base vs tier 1 vs tier 2
            const calcBase = await request(ctx.app)
                .post('/api/pricing/calculate')
                .set(ctx.headers.kasirHeader())
                .send({ product_id: pricingProdId, quantity: 5 });
            expect(calcBase.status).toBe(200);
            expect(calcBase.body.is_grosir).toBe(false);
            expect(calcBase.body.total).toBe(5000);

            const calcTier1 = await request(ctx.app)
                .post('/api/pricing/calculate')
                .set(ctx.headers.kasirHeader())
                .send({ product_id: pricingProdId, quantity: 20 });
            expect(calcTier1.status).toBe(200);
            expect(calcTier1.body.is_grosir).toBe(true);
            expect(calcTier1.body.harga_grosir).toBe(900);
            expect(calcTier1.body.total).toBe(18000);

            const calcTier2 = await request(ctx.app)
                .post('/api/pricing/calculate')
                .set(ctx.headers.kasirHeader())
                .send({ product_id: pricingProdId, quantity: 60 });
            expect(calcTier2.status).toBe(200);
            expect(calcTier2.body.harga_grosir).toBe(800);
            expect(calcTier2.body.total).toBe(48000);

            const badCalc = await request(ctx.app)
                .post('/api/pricing/calculate')
                .set(ctx.headers.kasirHeader())
                .send({ product_id: pricingProdId, quantity: 0 });
            expect(badCalc.status).toBe(400);

            const missingCalc = await request(ctx.app)
                .post('/api/pricing/calculate')
                .set(ctx.headers.kasirHeader())
                .send({ product_id: 'prod-missing-999', quantity: 10 });
            expect(missingCalc.status).toBe(404);

            // Delete rules via empty array and verify CREATE + DELETE logs
            const saveDelete = await request(ctx.app)
                .post('/api/pricing/rules')
                .set(ctx.headers.adminHeader())
                .send({ product_id: pricingProdId, rules: [] });
            expect(saveDelete.status).toBe(200);

            const logsRes = await request(ctx.app)
                .get('/api/pricing/logs')
                .set(ctx.headers.adminHeader());
            expect(logsRes.status).toBe(200);
            expect(logsRes.body.some((l) => l.action === 'CREATE')).toBe(true);
            expect(logsRes.body.some((l) => l.action === 'DELETE')).toBe(true);

            // Public & form-data & binding
            const formDataRes = await request(ctx.app)
                .get('/api/pricing/form-data')
                .set(ctx.headers.kasirHeader());
            expect(formDataRes.status).toBe(200);
            expect(formDataRes.body.products.some((p) => p.id === pricingProdId)).toBe(true);

            const publicAllRes = await request(ctx.app).get('/api/pricing/public/all');
            expect(publicAllRes.status).toBe(200);
            expect(publicAllRes.body.binding.some((b) => b.id === jilidProdId)).toBe(true);
            expect(Array.isArray(publicAllRes.body.print)).toBe(true);

            // Soft-delete pricing product and verify excluded from form-data & calculate
            await request(ctx.app)
                .delete(`/api/products/${pricingProdId}`)
                .set(ctx.headers.adminHeader());

            const formAfterDel = await request(ctx.app)
                .get('/api/pricing/form-data')
                .set(ctx.headers.kasirHeader());
            expect(formAfterDel.body.products.some((p) => p.id === pricingProdId)).toBe(false);

            const calcAfterDel = await request(ctx.app)
                .post('/api/pricing/calculate')
                .set(ctx.headers.kasirHeader())
                .send({ product_id: pricingProdId, quantity: 10 });
            expect(calcAfterDel.status).toBe(404);
        });
    });

    describe('7. Dialect Helper Sanity', () => {
        it('generates valid SQLite and MySQL expressions for M1-B queries', () => {
            const { sqlCastSigned, sqlCastDecimal, sqlGreatestZero, buildBulkInsert } = ctx.database;

            expect(sqlCastSigned('x', 'sqlite')).toBe('CAST(x AS INTEGER)');
            expect(sqlCastSigned('x', 'mysql')).toBe('CAST(x AS SIGNED)');
            expect(sqlCastDecimal('x', 20, 2, 'sqlite')).toBe('CAST(x AS REAL)');
            expect(sqlCastDecimal('x', 20, 2, 'mysql')).toBe('CAST(x AS DECIMAL(20,2))');
            expect(sqlGreatestZero('stock - ?', 'sqlite')).toBe('MAX(0, stock - ?)');
            expect(sqlGreatestZero('stock - ?', 'mysql')).toBe('GREATEST(0, stock - ?)');

            const bulk = buildBulkInsert('tiered_pricing_rules', ['product_id', 'min_kuantitas'], [
                ['p1', 10],
                ['p1', 50]
            ]);
            expect(bulk.sql).toBe('INSERT INTO tiered_pricing_rules (product_id, min_kuantitas) VALUES (?, ?), (?, ?)');
            expect(bulk.params).toEqual(['p1', 10, 'p1', 50]);
        });
    });
});
