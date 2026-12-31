'use strict';

const request = require('supertest');
const { createTestApp } = require('./helpers/testApp');
const {
    parseToDate,
    getJakartaDateString,
    getJakartaTimestamp,
    getJakartaIsoString,
    getJakartaDayBounds,
    getJakartaDateRange,
    addJakartaDays
} = require('../utils/timezone');

describe('M2-A: Cashier Transactions, Shifts, Timezone & Carry-Forward Hardening', () => {
    let ctx;

    beforeAll(async () => {
        ctx = await createTestApp();
    });

    afterAll(async () => {
        if (ctx) await ctx.teardown();
    });

    // ─── Suite 1: Asia/Jakarta Timezone Utility ─────────────────────────────────
    describe('1. Asia/Jakarta Timezone Utility (utils/timezone.js)', () => {
        it('converts UTC instants across midnight to Asia/Jakarta (UTC+7)', () => {
            const utcInstant = '2026-12-06T20:00:00Z'; // 2026-12-07 03:00:00 WIB
            expect(getJakartaDateString(utcInstant)).toBe('2026-12-07');
            expect(getJakartaTimestamp(utcInstant)).toBe('2026-12-07 03:00:00');
            expect(getJakartaIsoString(utcInstant)).toBe('2026-12-07T03:00:00+07:00');
        });

        it('handles date-only strings, day bounds, date ranges, and day arithmetic in WIB', () => {
            expect(getJakartaDateString('2026-12-06')).toBe('2026-12-06');
            expect(getJakartaTimestamp('2026-12-06')).toBe('2026-12-06 00:00:00');
            expect(getJakartaDayBounds('2026-12-06')).toEqual({
                date: '2026-12-06',
                start: '2026-12-06 00:00:00',
                end: '2026-12-06 23:59:59'
            });
            expect(getJakartaDateRange('2026-12-01', '2026-12-07')).toEqual({
                dateFrom: '2026-12-01',
                dateTo: '2026-12-07',
                start: '2026-12-01 00:00:00',
                end: '2026-12-07 23:59:59'
            });
            expect(addJakartaDays(1, '2026-12-31')).toBe('2027-01-01');
            expect(addJakartaDays(-2, '2026-03-01')).toBe('2026-02-27');
        });

        it('strictly rejects invalid dates and calendar rollovers', () => {
            expect(parseToDate('999')).toBeNull();
            expect(parseToDate('2026-02-30')).toBeNull();
            expect(parseToDate('2026-04-31')).toBeNull();
            expect(parseToDate('2026-13-01')).toBeNull();
            expect(parseToDate('12/01/2026')).toBeNull();
            expect(parseToDate('   ')).toBeNull();
            expect(parseToDate({})).toBeNull();
            expect(getJakartaDateString('2026-02-30')).toBeNull();
            expect(getJakartaTimestamp('invalid-date')).toBeNull();
            expect(getJakartaDayBounds('2026-02-29')).toBeNull();
            expect(getJakartaDateRange('2026-02-30', '2026-12-01')).toBeNull();
        });
    });

    // ─── Suite 2: Cashier Transactions Engine ───────────────────────────────────
    describe('2. Cashier Transactions Engine (POST/GET/PUT/DELETE /api/transactions)', () => {
        const prodAtkId = 'prod-m2a-atk';
        const prodTierId = 'prod-m2a-tier';
        const prodJasaId = 'prod-m2a-jasa';
        const matBannerId = 'mat-m2a-banner';
        const matA4Id = 'mat-m2a-a4';
        const fcPriceId = 'fc-m2a-a4bw1';
        const custId = 'cust-m2a-1';

        beforeAll(async () => {
            await ctx.db.query(
                `INSERT INTO products (id, code, name, buy_price, sell_price, stock, min_stock, unit, type, is_deleted)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
                [prodAtkId, 'ATK-M2A-01', 'Pulpen Pilot M2A', 2000, 5000, 10, 2, 'pcs', 'barang']
            );
            await ctx.db.query(
                `INSERT INTO products (id, code, name, buy_price, sell_price, stock, min_stock, unit, type, is_deleted)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
                [prodTierId, 'TIER-M2A-01', 'Kertas Brosur Tier', 1000, 3000, 50, 5, 'lembar', 'barang']
            );
            await ctx.db.query(
                `INSERT INTO tiered_pricing_rules (product_id, min_kuantitas, max_kuantitas, diskon_persen, harga_per_unit_akhir, urutan_tier)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [prodTierId, 10, null, 20, 2400, 1]
            );
            await ctx.db.query(
                `INSERT INTO products (id, code, name, buy_price, sell_price, stock, min_stock, unit, type, is_deleted)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
                [prodJasaId, 'JASA-M2A-01', 'Jasa Laminating', 0, 4000, 999999, 0, 'pcs', 'jasa']
            );
            await ctx.db.query(
                `INSERT INTO materials (id, nama_bahan, kategori, satuan, harga_modal, harga_jual, stok_saat_ini, stok_minimum, is_active)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
                [matBannerId, 'Flexy Banner 280gr', 'digital', 'm2', 12000, 25000, 20, 2]
            );
            await ctx.db.query(
                `INSERT INTO materials (id, nama_bahan, kategori, satuan, harga_modal, harga_jual, stok_saat_ini, stok_minimum, is_active)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1)`,
                [matA4Id, 'Kertas HVS A4 70gr M2A', 'fotocopy', 'rim', 40000, 500, 2, 0.5]
            );
            await ctx.db.query(
                `INSERT INTO fotocopy_prices (id, paper, color, side, price, label)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [fcPriceId, 'A4', 'bw', '1', 350, 'A4 - B/W - 1 Sisi']
            );
            await ctx.db.query(
                `INSERT INTO customers (id, name, phone, total_trx, total_spend)
                 VALUES (?, ?, ?, 0, 0)`,
                [custId, 'Pelanggan M2A', '08123456789']
            );
        });

        it('enforces auth, RBAC, and admin-only price_override', async () => {
            const payload = {
                items: [{ product_id: prodAtkId, name: 'Pulpen Pilot M2A', qty: 1 }],
                paid_amount: 5000
            };

            expect((await request(ctx.app).post('/api/transactions').send(payload)).status).toBe(401);
            expect((await request(ctx.app).post('/api/transactions').set(ctx.headers.operatorHeader()).send(payload)).status).toBe(403);
            expect((await request(ctx.app).post('/api/transactions').set(ctx.headers.teknisiHeader()).send(payload)).status).toBe(403);

            // Kasir cannot override price
            const kasirOverride = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.kasirHeader())
                .send({
                    items: [{ product_id: prodAtkId, name: 'Pulpen Pilot M2A', qty: 1, unit_price: 100, price_override: true }],
                    paid_amount: 100
                });
            expect(kasirOverride.status).toBe(403);

            // Admin CAN override price
            const adminOverride = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.adminHeader())
                .send({
                    items: [{ product_id: prodAtkId, name: 'Pulpen Pilot M2A', qty: 1, unit_price: 4500, price_override: true }],
                    paid_amount: 5000
                });
            expect(adminOverride.status).toBe(201);
            expect(adminOverride.body.total).toBe(4500);
            expect(adminOverride.body.change_amount).toBe(500);

            // Restore stock by deleting the admin override transaction
            const delRes = await request(ctx.app)
                .delete(`/api/transactions/${adminOverride.body.id}`)
                .set(ctx.headers.adminHeader());
            expect(delRes.status).toBe(200);
        });

        it('recomputes catalog, tiered, fotocopy, material, discount, PPN, change, and defaults omitted date in WIB', async () => {
            // Tampered unit_price=1 on catalog & tiered items must be ignored by server!
            const res = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.kasirHeader())
                .send({
                    customer_id: custId,
                    customer_name: 'Pelanggan M2A',
                    // Omitted date! Must not crash on date.split('T')
                    discount_type: 'percent',
                    discount_value: 10,
                    tax_rate: 11,
                    payment_method: 'tunai',
                    paid_amount: 150000,
                    items: [
                        // 2 * 5000 = 10000 (tampered unit_price=1 ignored)
                        { product_id: prodAtkId, name: 'Pulpen Pilot M2A', qty: 2, unit_price: 1 },
                        // 10 * 2400 (tier) = 24000 (tampered unit_price=10 ignored)
                        { product_id: prodTierId, name: 'Kertas Brosur Tier', qty: 10, unit_price: 10 },
                        // Fotocopy lookup: 20 * 350 = 7000
                        { fotocopy_id: fcPriceId, name: 'Fotocopy A4 BW', qty: 20, type: 'fotocopy', unit_price: 1 },
                        // Material item: 2m x 1.5m = 3m2 * 25000 = 75000 unit + 5000 design_cost = 80000
                        { material_id: matBannerId, name: 'Spanduk Flexy', qty: 1, width: 2, height: 1.5, design_cost: 5000, unit_price: 1 },
                        // Jasa item: 1 * 4000 = 4000
                        { product_id: prodJasaId, name: 'Jasa Laminating', qty: 1 }
                    ]
                });

            expect(res.status).toBe(201);
            // subtotal = 10000 + 24000 + 7000 + 80000 + 4000 = 125000
            // discount (10%) = 12500 -> taxable = 112500
            // tax (11%) = Math.round(112500 * 0.11) = 12375
            // total = 112500 + 12375 = 124875
            // change = 150000 - 124875 = 25125
            expect(res.body.subtotal).toBe(125000);
            expect(res.body.discount).toBe(12500);
            expect(res.body.tax_amount).toBe(12375);
            expect(res.body.total).toBe(124875);
            expect(res.body.change_amount).toBe(25125);
            expect(res.body.status).toBe('paid');
            expect(res.body.date).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);

            const todayWib = getJakartaDateString();
            const [cfRows] = await ctx.db.query('SELECT date, amount FROM cash_flow WHERE reference_id = ?', [res.body.id]);
            expect(cfRows).toHaveLength(1);
            expect(cfRows[0].date).toBe(todayWib);
            expect(Number(cfRows[0].amount)).toBe(124875);

            // Verify stock deductions: ATK 10->8, Tier 50->40, Banner 20->17 (2*1.5*1 = 3 m2), A4 rim 2 - 20/500 = 1.96
            const [atkRows] = await ctx.db.query('SELECT stock FROM products WHERE id = ?', [prodAtkId]);
            expect(Number(atkRows[0].stock)).toBe(8);
            const [tierRows] = await ctx.db.query('SELECT stock FROM products WHERE id = ?', [prodTierId]);
            expect(Number(tierRows[0].stock)).toBe(40);
            const [bannerRows] = await ctx.db.query('SELECT stok_saat_ini FROM materials WHERE id = ?', [matBannerId]);
            expect(Number(bannerRows[0].stok_saat_ini)).toBeCloseTo(17, 4);
            const [a4Rows] = await ctx.db.query('SELECT stok_saat_ini FROM materials WHERE id = ?', [matA4Id]);
            expect(Number(a4Rows[0].stok_saat_ini)).toBeCloseTo(1.96, 4);

            // Verify /history/today finds it
            const todayRes = await request(ctx.app).get('/api/transactions/history/today').set(ctx.headers.kasirHeader());
            expect(todayRes.status).toBe(200);
            expect(todayRes.body.some((t) => t.id === res.body.id)).toBe(true);
        });

        it('rejects paid status when paid < total, invalid date strings, and insufficient stock atomically (409 rollback)', async () => {
            // status='paid' with insufficient payment -> 400
            const underpaid = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.kasirHeader())
                .send({
                    items: [{ product_id: prodAtkId, name: 'Pulpen Pilot M2A', qty: 1 }],
                    paid_amount: 1000,
                    status: 'paid'
                });
            expect(underpaid.status).toBe(400);

            // Invalid date -> 400
            const badDate = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.kasirHeader())
                .send({
                    date: '2026-02-30',
                    items: [{ product_id: prodAtkId, name: 'Pulpen Pilot M2A', qty: 1 }],
                    paid_amount: 5000
                });
            expect(badDate.status).toBe(400);

            // Record stock snapshot before atomic rollback tests
            const [beforeAtk] = await ctx.db.query('SELECT stock FROM products WHERE id = ?', [prodAtkId]);
            const [beforeTier] = await ctx.db.query('SELECT stock FROM products WHERE id = ?', [prodTierId]);
            const [beforeTrxCount] = await ctx.db.query('SELECT COUNT(*) AS cnt FROM transactions');

            // Item 1 succeeds (qty 2 of 8), Item 2 exceeds stock (qty 999 of 40) -> 409 full rollback
            const multiFail = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.kasirHeader())
                .send({
                    items: [
                        { product_id: prodAtkId, name: 'Pulpen Pilot M2A', qty: 2 },
                        { product_id: prodTierId, name: 'Kertas Brosur Tier', qty: 999 }
                    ],
                    paid_amount: 5000000
                });
            expect(multiFail.status).toBe(409);

            // Duplicate product lines in same cart exceeding stock (5 + 5 = 10 > 8 available) -> 409 rollback
            const dupLineFail = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.kasirHeader())
                .send({
                    items: [
                        { product_id: prodAtkId, name: 'Pulpen Pilot M2A', qty: 5 },
                        { product_id: prodAtkId, name: 'Pulpen Pilot M2A', qty: 5 }
                    ],
                    paid_amount: 100000
                });
            expect(dupLineFail.status).toBe(409);

            // Insufficient material stock -> 409 rollback
            const matFail = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.kasirHeader())
                .send({
                    items: [
                        { product_id: prodAtkId, name: 'Pulpen Pilot M2A', qty: 1 },
                        { material_id: matBannerId, name: 'Banner Raksasa', qty: 500 }
                    ],
                    paid_amount: 10000000
                });
            expect(matFail.status).toBe(409);

            // Verify zero partial stock mutations or orphan transactions
            const [afterAtk] = await ctx.db.query('SELECT stock FROM products WHERE id = ?', [prodAtkId]);
            const [afterTier] = await ctx.db.query('SELECT stock FROM products WHERE id = ?', [prodTierId]);
            const [afterTrxCount] = await ctx.db.query('SELECT COUNT(*) AS cnt FROM transactions');
            expect(Number(afterAtk[0].stock)).toBe(Number(beforeAtk[0].stock));
            expect(Number(afterTier[0].stock)).toBe(Number(beforeTier[0].stock));
            expect(Number(afterTrxCount[0].cnt)).toBe(Number(beforeTrxCount[0].cnt));
        });

        it('handles PUT /:id partial Receivables update, full items stock diff, and cash_flow reconciliation', async () => {
            // Create debt transaction with 2 units of prodAtkId (stock 8 -> 6)
            const createRes = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.kasirHeader())
                .send({
                    customer_id: custId,
                    customer_name: 'Budi Piutang',
                    payment_method: 'cicilan',
                    paid_amount: 4000,
                    status: 'debt',
                    items: [{ product_id: prodAtkId, name: 'Pulpen Pilot M2A', qty: 2 }]
                });
            expect(createRes.status).toBe(201);
            const trxId = createRes.body.id;

            // Missing ID -> 404
            expect((await request(ctx.app).put('/api/transactions/nonexistent-trx').set(ctx.headers.kasirHeader()).send({ paidAmount: 5000 })).status).toBe(404);

            // Partial ReceivablesPage update (omits items, customerName, paymentType)
            const partialRes = await request(ctx.app)
                .put(`/api/transactions/${trxId}`)
                .set(ctx.headers.kasirHeader())
                .send({ paidAmount: 10000, status: 'Lunas' });
            expect(partialRes.status).toBe(200);
            expect(partialRes.body.status).toBe('paid');
            expect(partialRes.body.paid).toBe(10000);

            const [afterPartial] = await ctx.db.query('SELECT customer_name, payment_type FROM transactions WHERE id = ?', [trxId]);
            expect(afterPartial[0].customer_name).toBe('Budi Piutang');
            expect(afterPartial[0].payment_type).toBe('cicilan');

            // Attempt full item edit with insufficient stock -> 409 and stock remains 6!
            const badEdit = await request(ctx.app)
                .put(`/api/transactions/${trxId}`)
                .set(ctx.headers.kasirHeader())
                .send({
                    items: [{ product_id: prodAtkId, name: 'Pulpen Pilot M2A', qty: 999 }],
                    paid_amount: 10000
                });
            expect(badEdit.status).toBe(409);
            const [stockAfterBadEdit] = await ctx.db.query('SELECT stock FROM products WHERE id = ?', [prodAtkId]);
            expect(Number(stockAfterBadEdit[0].stock)).toBe(6);

            // Valid item replacement: change qty from 2 to 1 (total 5000, paid 5000) -> stock 6 -> 7, cash_flow reconciled to 5000
            const goodEdit = await request(ctx.app)
                .put(`/api/transactions/${trxId}`)
                .set(ctx.headers.kasirHeader())
                .send({
                    items: [{ product_id: prodAtkId, name: 'Pulpen Pilot M2A', qty: 1 }],
                    paid_amount: 5000
                });
            expect(goodEdit.status).toBe(200);
            expect(goodEdit.body.total).toBe(5000);

            const [stockAfterGoodEdit] = await ctx.db.query('SELECT stock FROM products WHERE id = ?', [prodAtkId]);
            expect(Number(stockAfterGoodEdit[0].stock)).toBe(7);

            const [cfSum] = await ctx.db.query("SELECT SUM(amount) AS total_in FROM cash_flow WHERE reference_id = ? AND type = 'in'", [trxId]);
            expect(Number(cfSum[0].total_in)).toBe(5000);
        });

        it('DELETE /:id restores stock, reverses cash_flow, and voids ONLY linked dp_task_id (never by customer_name)', async () => {
            const linkedTaskId = 'DP-LINKED-M2A';
            const unrelatedTaskId = 'DP-UNRELATED-UMUM';

            await ctx.db.query(
                `INSERT INTO dp_tasks (id, status, customerName, title, type, qty)
                 VALUES (?, 'menunggu_desain', 'Umum', 'Linked Banner', 'digital', 1)`,
                [linkedTaskId]
            );
            await ctx.db.query(
                `INSERT INTO dp_tasks (id, status, customerName, title, type, qty)
                 VALUES (?, 'menunggu_desain', 'Umum', 'Unrelated Umum Banner', 'digital', 1)`,
                [unrelatedTaskId]
            );

            const [stockBefore] = await ctx.db.query('SELECT stock FROM products WHERE id = ?', [prodAtkId]);

            const createRes = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.kasirHeader())
                .send({
                    customer_name: 'Umum',
                    dp_task_id: linkedTaskId,
                    paid_amount: 15000,
                    items: [{ product_id: prodAtkId, name: 'Pulpen Pilot M2A', qty: 3 }]
                });
            expect(createRes.status).toBe(201);
            const trxId = createRes.body.id;

            const delRes = await request(ctx.app)
                .delete(`/api/transactions/${trxId}`)
                .set(ctx.headers.kasirHeader());
            expect(delRes.status).toBe(200);

            // Second delete -> 404
            expect((await request(ctx.app).delete(`/api/transactions/${trxId}`).set(ctx.headers.kasirHeader())).status).toBe(404);

            // Already void transaction -> 409
            await ctx.db.query(
                `INSERT INTO transactions (id, invoice_no, date, customer_name, user_id, user_name, type, subtotal, discount, total, paid, change_amount, payment_type, status)
                 VALUES ('trx-already-void', 'INV-VOID-M2A', '2026-12-06 10:00:00', 'Umum', 'u2', 'Kasir', 'pos', 5000, 0, 5000, 0, 0, 'tunai', 'void')`
            );
            expect((await request(ctx.app).delete('/api/transactions/trx-already-void').set(ctx.headers.kasirHeader())).status).toBe(409);

            // Stock restored
            const [stockAfter] = await ctx.db.query('SELECT stock FROM products WHERE id = ?', [prodAtkId]);
            expect(Number(stockAfter[0].stock)).toBe(Number(stockBefore[0].stock));

            // cash_flow deleted
            const [cfAfter] = await ctx.db.query('SELECT id FROM cash_flow WHERE reference_id = ?', [trxId]);
            expect(cfAfter).toHaveLength(0);

            // ONLY linked dp_task_id is voided; unrelated 'Umum' task stays 'menunggu_desain'
            const [dpRows] = await ctx.db.query('SELECT id, status FROM dp_tasks WHERE id IN (?, ?)', [linkedTaskId, unrelatedTaskId]);
            const dpMap = Object.fromEntries(dpRows.map((r) => [r.id, r.status]));
            expect(dpMap[linkedTaskId]).toBe('batal');
            expect(dpMap[unrelatedTaskId]).toBe('menunggu_desain');
        });

        it('PUT /:id/pay records cash_flow.date in Asia/Jakarta timezone', async () => {
            const createRes = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.kasirHeader())
                .send({
                    customer_name: 'Pelanggan Pay WIB',
                    paid_amount: 0,
                    status: 'debt',
                    items: [{ product_id: prodAtkId, name: 'Pulpen Pilot M2A', qty: 2 }]
                });
            expect(createRes.status).toBe(201);

            const payRes = await request(ctx.app)
                .put(`/api/transactions/${createRes.body.id}/pay`)
                .set(ctx.headers.kasirHeader())
                .send({ paidAmount: 10000, paymentMethod: 'QRIS' });
            expect(payRes.status).toBe(200);
            expect(payRes.body.status).toBe('paid');

            const [cfRows] = await ctx.db.query('SELECT date, amount FROM cash_flow WHERE reference_id = ?', [createRes.body.id]);
            expect(cfRows).toHaveLength(1);
            expect(cfRows[0].date).toBe(getJakartaDateString());
            expect(Number(cfRows[0].amount)).toBe(10000);
        });

        it('remediation 1 & 4: deducts width*height*qty for m2 area materials, blocks >stock with 409, restores on PUT/DELETE, and halves numeric side=2 page fotocopy', async () => {
            const matRollId = 'mat-m2a-roll-area';
            await ctx.db.query(
                `INSERT INTO materials (id, nama_bahan, kategori, satuan, harga_modal, harga_jual, stok_saat_ini, stok_minimum, is_active)
                 VALUES (?, 'Vinyl Roll Area', 'digital', 'm2', 10000, 20000, 5, 1, 1)`,
                [matRollId]
            );

            // 2m * 1.5m * qty 2 = 6 m2 > 5 m2 available -> 409 rollback
            const overArea = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.kasirHeader())
                .send({
                    paid_amount: 120000,
                    items: [{
                        name: 'Banner Vinyl 2x1.5',
                        type: 'digital',
                        qty: 2,
                        meta: { materialId: matRollId, width: 2, height: 1.5, isLembar: false }
                    }]
                });
            expect(overArea.status).toBe(409);
            const [stockAfterOver] = await ctx.db.query('SELECT stok_saat_ini FROM materials WHERE id = ?', [matRollId]);
            expect(Number(stockAfterOver[0].stok_saat_ini)).toBe(5);

            // 2m * 1.5m * qty 1 = 3 m2 -> 201, stock 5 -> 2
            const okArea = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.kasirHeader())
                .send({
                    paid_amount: 60000,
                    items: [{
                        material_id: matRollId,
                        name: 'Banner Vinyl 2x1.5',
                        type: 'digital',
                        qty: 1,
                        width: 2,
                        height: 1.5
                    }]
                });
            expect(okArea.status).toBe(201);
            expect(okArea.body.total).toBe(60000);
            const [stockAfterOk] = await ctx.db.query('SELECT stok_saat_ini FROM materials WHERE id = ?', [matRollId]);
            expect(Number(stockAfterOk[0].stok_saat_ini)).toBeCloseTo(2, 4);

            // PUT /:id changes to 1m * 1m * qty 1 = 1 m2 -> restores 3 (to 5), deducts 1 -> 4
            const putArea = await request(ctx.app)
                .put(`/api/transactions/${okArea.body.id}`)
                .set(ctx.headers.kasirHeader())
                .send({
                    paid_amount: 20000,
                    items: [{
                        material_id: matRollId,
                        name: 'Banner Vinyl 1x1',
                        type: 'digital',
                        qty: 1,
                        width: 1,
                        height: 1
                    }]
                });
            expect(putArea.status).toBe(200);
            const [stockAfterPut] = await ctx.db.query('SELECT stok_saat_ini FROM materials WHERE id = ?', [matRollId]);
            expect(Number(stockAfterPut[0].stok_saat_ini)).toBeCloseTo(4, 4);

            // DELETE /:id restores exact 1 m2 -> 5
            const delArea = await request(ctx.app)
                .delete(`/api/transactions/${okArea.body.id}`)
                .set(ctx.headers.kasirHeader());
            expect(delArea.status).toBe(200);
            const [stockAfterDel] = await ctx.db.query('SELECT stok_saat_ini FROM materials WHERE id = ?', [matRollId]);
            expect(Number(stockAfterDel[0].stok_saat_ini)).toBeCloseTo(5, 4);

            // Numeric meta.side = 2 with inputMode = 'page' on A4 rim halves sheets: ceil(10 / 2) = 5 -> 5/500 = 0.01 rim
            const [a4Before] = await ctx.db.query('SELECT stok_saat_ini FROM materials WHERE id = ?', [matA4Id]);
            const fcDouble = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.kasirHeader())
                .send({
                    paid_amount: 5000,
                    items: [{
                        name: 'Fotocopy HVS A4 Bolak-balik',
                        type: 'fotocopy',
                        qty: 10,
                        unit_price: 500,
                        meta: { paper: 'A4', color: 'bw', side: 2, inputMode: 'page' }
                    }]
                });
            expect(fcDouble.status).toBe(201);
            const [a4After] = await ctx.db.query('SELECT stok_saat_ini FROM materials WHERE id = ?', [matA4Id]);
            expect(Number(a4After[0].stok_saat_ini)).toBeCloseTo(Number(a4Before[0].stok_saat_ini) - 0.01, 4);
        });

        it('remediation 2 & 3: blocks MANUAL_ID_PREFIX_RE barang price tampering and non-admin tax_rate bypass when tax_enabled=true', async () => {
            // Kasir sending manual prefix ID with type='barang' -> 403
            const tamperFc = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.kasirHeader())
                .send({
                    paid_amount: 1,
                    items: [{ product_id: 'fc-tamper', name: 'Pulpen Tamper', type: 'barang', qty: 1, unit_price: 1 }]
                });
            expect(tamperFc.status).toBe(403);

            const tamperBanner = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.kasirHeader())
                .send({
                    paid_amount: 1,
                    items: [{ product_id: 'banner-tamper', name: 'Barang Banner Tamper', type: 'barang', qty: 1, unit_price: 1 }]
                });
            expect(tamperBanner.status).toBe(403);

            // Admin without price_override -> 400; with price_override -> 201
            const adminNoOverride = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.adminHeader())
                .send({
                    paid_amount: 1000,
                    items: [{ product_id: 'fc-tamper', name: 'Manual Barang', type: 'barang', qty: 1, unit_price: 1000 }]
                });
            expect(adminNoOverride.status).toBe(400);

            const adminWithOverride = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.adminHeader())
                .send({
                    paid_amount: 1000,
                    items: [{ product_id: 'fc-tamper', name: 'Manual Barang Override', type: 'barang', qty: 1, unit_price: 1000, price_override: true }]
                });
            expect(adminWithOverride.status).toBe(201);

            // Legitimate restored pending item with type='service' remains allowed
            const restoredService = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.kasirHeader())
                .send({
                    paid_amount: 5000,
                    items: [{ product_id: 'restored-1234', name: 'Jasa Restored', type: 'service', qty: 1, unit_price: 5000 }]
                });
            expect(restoredService.status).toBe(201);

            // Tax bypass guard when settings.tax_enabled === 'true'
            await ctx.db.query("UPDATE settings SET value = 'true' WHERE `key` = 'tax_enabled'");
            await ctx.db.query("UPDATE settings SET value = '11' WHERE `key` = 'tax_percentage'");
            try {
                // Kasir explicitly sends tax_rate: 0 -> 403
                const kasirZeroTax = await request(ctx.app)
                    .post('/api/transactions')
                    .set(ctx.headers.kasirHeader())
                    .send({
                        tax_rate: 0,
                        paid_amount: 10000,
                        items: [{ product_id: prodAtkId, name: 'Pulpen Pilot M2A', qty: 2 }]
                    });
                expect(kasirZeroTax.status).toBe(403);

                // Kasir omits tax_rate -> server applies 11% PPN (10000 + 1100 = 11100)
                const kasirDefaultTax = await request(ctx.app)
                    .post('/api/transactions')
                    .set(ctx.headers.kasirHeader())
                    .send({
                        paid_amount: 11100,
                        items: [{ product_id: prodAtkId, name: 'Pulpen Pilot M2A', qty: 2 }]
                    });
                expect(kasirDefaultTax.status).toBe(201);
                expect(kasirDefaultTax.body.tax_amount).toBe(1100);
                expect(kasirDefaultTax.body.total).toBe(11100);

                // Kasir cannot zero tax on PUT /:id either -> 403
                const kasirPutZeroTax = await request(ctx.app)
                    .put(`/api/transactions/${kasirDefaultTax.body.id}`)
                    .set(ctx.headers.kasirHeader())
                    .send({ tax_rate: 0 });
                expect(kasirPutZeroTax.status).toBe(403);

                // Admin CAN override tax_rate: 0 -> 201
                const adminZeroTax = await request(ctx.app)
                    .post('/api/transactions')
                    .set(ctx.headers.adminHeader())
                    .send({
                        tax_rate: 0,
                        paid_amount: 10000,
                        items: [{ product_id: prodAtkId, name: 'Pulpen Pilot M2A', qty: 2 }]
                    });
                expect(adminZeroTax.status).toBe(201);
                expect(adminZeroTax.body.tax_amount).toBe(0);
                expect(adminZeroTax.body.total).toBe(10000);
            } finally {
                await ctx.db.query("UPDATE settings SET value = 'false' WHERE `key` = 'tax_enabled'");
            }
        });

        it('remediation 5, 6 & 7: reconciles pending cash_flow/promotion, PUT date/discount/customer/void, POST void & multi-dp DELETE', async () => {
            const custA = 'cust-m2a-reconcile-a';
            const custB = 'cust-m2a-reconcile-b';
            await ctx.db.query(
                "INSERT INTO customers (id, name, phone, total_trx, total_spend) VALUES (?, 'Cust A', '08111', 0, 0), (?, 'Cust B', '08222', 0, 0)",
                [custA, custB]
            );

            // 5a: Pending with paid_amount=5000 -> PUT /:id/pay 5000 records full 10000 in cash_flow & total_spend
            const pendingTrx = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.kasirHeader())
                .send({
                    customer_id: custA,
                    status: 'pending',
                    paid_amount: 5000,
                    items: [{ name: 'Jasa Cetak Pending', type: 'jasa', qty: 1, unit_price: 10000 }]
                });
            expect(pendingTrx.status).toBe(201);
            const [cfPendInit] = await ctx.db.query("SELECT COALESCE(SUM(amount), 0) AS s FROM cash_flow WHERE reference_id = ? AND type = 'in'", [pendingTrx.body.id]);
            expect(Number(cfPendInit[0].s)).toBe(0);

            const payPending = await request(ctx.app)
                .put(`/api/transactions/${pendingTrx.body.id}/pay`)
                .set(ctx.headers.kasirHeader())
                .send({ paidAmount: 5000, paymentMethod: 'tunai' });
            expect(payPending.status).toBe(200);
            expect(payPending.body.status).toBe('paid');
            const [cfPendAfter] = await ctx.db.query("SELECT COALESCE(SUM(amount), 0) AS s FROM cash_flow WHERE reference_id = ? AND type = 'in'", [pendingTrx.body.id]);
            expect(Number(cfPendAfter[0].s)).toBe(10000);
            const [custAAfterPay] = await ctx.db.query('SELECT total_trx, total_spend FROM customers WHERE id = ?', [custA]);
            expect(Number(custAAfterPay[0].total_trx)).toBe(1);
            expect(Number(custAAfterPay[0].total_spend)).toBe(10000);

            // 5b: PUT /:id with paid_amount on pending promotes status & records cash_flow
            const pending2 = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.kasirHeader())
                .send({
                    status: 'pending',
                    paid_amount: 0,
                    items: [{ name: 'Jasa Pending 2', type: 'jasa', qty: 1, unit_price: 10000 }]
                });
            expect(pending2.status).toBe(201);
            const putPromote = await request(ctx.app)
                .put(`/api/transactions/${pending2.body.id}`)
                .set(ctx.headers.kasirHeader())
                .send({ paid_amount: 10000 });
            expect(putPromote.status).toBe(200);
            expect(putPromote.body.status).toBe('paid');
            const [cfPend2] = await ctx.db.query("SELECT COALESCE(SUM(amount), 0) AS s FROM cash_flow WHERE reference_id = ? AND type = 'in'", [pending2.body.id]);
            expect(Number(cfPend2[0].s)).toBe(10000);

            // 6a & 6b: PUT /:id date updates cash_flow.date even without amount change; discount_value without items recomputes total
            const editTarget = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.kasirHeader())
                .send({
                    customer_id: custA,
                    date: '2026-12-05 10:00:00',
                    paid_amount: 10000,
                    items: [{ name: 'Jasa Edit', type: 'jasa', qty: 1, unit_price: 10000 }]
                });
            expect(editTarget.status).toBe(201);

            const putDateOnly = await request(ctx.app)
                .put(`/api/transactions/${editTarget.body.id}`)
                .set(ctx.headers.kasirHeader())
                .send({ date: '2026-12-06 11:00:00' });
            expect(putDateOnly.status).toBe(200);
            const [cfDateRows] = await ctx.db.query("SELECT date FROM cash_flow WHERE reference_id = ? AND type = 'in'", [editTarget.body.id]);
            expect(cfDateRows[0].date).toBe('2026-12-06');

            const putDiscountOnly = await request(ctx.app)
                .put(`/api/transactions/${editTarget.body.id}`)
                .set(ctx.headers.kasirHeader())
                .send({ discount_value: 2000 });
            expect(putDiscountOnly.status).toBe(200);
            expect(putDiscountOnly.body.discount).toBe(2000);
            expect(putDiscountOnly.body.total).toBe(8000);
            expect(putDiscountOnly.body.change_amount).toBe(2000);
            const [cfAfterDisc] = await ctx.db.query("SELECT COALESCE(SUM(amount), 0) AS s FROM cash_flow WHERE reference_id = ? AND type = 'in'", [editTarget.body.id]);
            expect(Number(cfAfterDisc[0].s)).toBe(8000);

            // 6c: customer_id reassignment A -> B reconciles total_trx & total_spend, then PUT status='void' decrements B
            const putCustSwap = await request(ctx.app)
                .put(`/api/transactions/${editTarget.body.id}`)
                .set(ctx.headers.kasirHeader())
                .send({ customer_id: custB });
            expect(putCustSwap.status).toBe(200);
            const [custAAfterSwap] = await ctx.db.query('SELECT total_trx, total_spend FROM customers WHERE id = ?', [custA]);
            const [custBAfterSwap] = await ctx.db.query('SELECT total_trx, total_spend FROM customers WHERE id = ?', [custB]);
            expect(Number(custAAfterSwap[0].total_trx)).toBe(1); // Only pendingTrx remains
            expect(Number(custAAfterSwap[0].total_spend)).toBe(10000);
            expect(Number(custBAfterSwap[0].total_trx)).toBe(1);
            expect(Number(custBAfterSwap[0].total_spend)).toBe(8000);

            const putVoidCustB = await request(ctx.app)
                .put(`/api/transactions/${editTarget.body.id}`)
                .set(ctx.headers.kasirHeader())
                .send({ status: 'void' });
            expect(putVoidCustB.status).toBe(200);
            const [custBAfterVoid] = await ctx.db.query('SELECT total_trx, total_spend FROM customers WHERE id = ?', [custB]);
            expect(Number(custBAfterVoid[0].total_trx)).toBe(0);
            expect(Number(custBAfterVoid[0].total_spend)).toBe(0);

            // 7a: POST with status='void' skips stock, dp_tasks, service_orders, cash_flow, and customer stats
            const [atkBeforeVoidPost] = await ctx.db.query('SELECT stock FROM products WHERE id = ?', [prodAtkId]);
            const postVoidRes = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.kasirHeader())
                .send({
                    customer_id: custB,
                    status: 'void',
                    paid_amount: 50000,
                    items: [
                        { product_id: prodAtkId, name: 'Pulpen Pilot M2A', qty: 2 },
                        { name: 'Spanduk Void Post', type: 'digital', qty: 1, unit_price: 20000 },
                        { name: 'Service Void Post', type: 'service_order', qty: 1, unit_price: 20000, meta: { device: 'VoidPrinter', issue: 'Test' } }
                    ]
                });
            expect(postVoidRes.status).toBe(201);
            const [atkAfterVoidPost] = await ctx.db.query('SELECT stock FROM products WHERE id = ?', [prodAtkId]);
            expect(Number(atkAfterVoidPost[0].stock)).toBe(Number(atkBeforeVoidPost[0].stock));
            const [custBAfterVoidPost] = await ctx.db.query('SELECT total_trx, total_spend FROM customers WHERE id = ?', [custB]);
            expect(Number(custBAfterVoidPost[0].total_trx)).toBe(0);
            const [voidDpRows] = await ctx.db.query("SELECT id FROM dp_tasks WHERE title = 'Spanduk Void Post'");
            expect(voidDpRows).toHaveLength(0);
            const [voidSrvRows] = await ctx.db.query("SELECT id FROM service_orders WHERE machine_info = 'VoidPrinter'");
            expect(voidSrvRows).toHaveLength(0);

            // 7b & 6d: Multi-digital items create 2 dp_tasks; DELETE voids ALL of them; PUT with items+void also voids ALL of them
            const multiDpDel = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.kasirHeader())
                .send({
                    paid_amount: 60000,
                    items: [
                        { name: 'Spanduk Multi A', type: 'digital', qty: 1, unit_price: 30000 },
                        { name: 'Spanduk Multi B', type: 'digital', qty: 1, unit_price: 30000 }
                    ]
                });
            expect(multiDpDel.status).toBe(201);
            const [multiDpBeforeDel] = await ctx.db.query("SELECT id, status FROM dp_tasks WHERE title IN ('Spanduk Multi A', 'Spanduk Multi B')");
            expect(multiDpBeforeDel).toHaveLength(2);
            expect(multiDpBeforeDel.every((r) => r.status === 'produksi')).toBe(true);

            const delMulti = await request(ctx.app)
                .delete(`/api/transactions/${multiDpDel.body.id}`)
                .set(ctx.headers.kasirHeader());
            expect(delMulti.status).toBe(200);
            const [multiDpAfterDel] = await ctx.db.query("SELECT id, status FROM dp_tasks WHERE title IN ('Spanduk Multi A', 'Spanduk Multi B')");
            expect(multiDpAfterDel.every((r) => r.status === 'batal')).toBe(true);

            const multiDpPut = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.kasirHeader())
                .send({
                    paid_amount: 40000,
                    items: [
                        { name: 'Spanduk PutVoid C', type: 'digital', qty: 1, unit_price: 20000 },
                        { name: 'Spanduk PutVoid D', type: 'digital', qty: 1, unit_price: 20000 }
                    ]
                });
            expect(multiDpPut.status).toBe(201);
            const putItemsVoid = await request(ctx.app)
                .put(`/api/transactions/${multiDpPut.body.id}`)
                .set(ctx.headers.kasirHeader())
                .send({
                    status: 'void',
                    items: [{ name: 'Spanduk PutVoid C', type: 'digital', qty: 1, unit_price: 20000 }]
                });
            expect(putItemsVoid.status).toBe(200);
            const [multiDpAfterPutVoid] = await ctx.db.query("SELECT id, status FROM dp_tasks WHERE title IN ('Spanduk PutVoid C', 'Spanduk PutVoid D')");
            expect(multiDpAfterPutVoid).toHaveLength(2);
            expect(multiDpAfterPutVoid.every((r) => r.status === 'batal')).toBe(true);
        });
    });

    // ─── Suite 3: Cashier Shifts Lifecycle ──────────────────────────────────────
    describe('3. Cashier Shift Management (/api/shifts)', () => {
        it('enforces auth, RBAC, open/current/close lifecycle, conflict guards, and expected_cash discrepancy math', async () => {
            expect((await request(ctx.app).get('/api/shifts/current')).status).toBe(401);
            expect((await request(ctx.app).post('/api/shifts/open').set(ctx.headers.operatorHeader()).send({ opening_cash: 100000 })).status).toBe(403);

            // Initially no open shift
            const initialCurrent = await request(ctx.app).get('/api/shifts/current').set(ctx.headers.kasirHeader());
            expect(initialCurrent.status).toBe(200);
            expect(initialCurrent.body).toBeNull();

            // Close without open shift -> 409
            expect((await request(ctx.app).post('/api/shifts/close').set(ctx.headers.kasirHeader()).send({ closing_cash: 100000 })).status).toBe(409);

            // Invalid opening_cash -> 400
            for (const bad of [-5000, [], true, 'abc', {}]) {
                const badOpen = await request(ctx.app)
                    .post('/api/shifts/open')
                    .set(ctx.headers.kasirHeader())
                    .send({ opening_cash: bad });
                expect(badOpen.status).toBe(400);
            }

            // Open shift for kasir
            const openRes = await request(ctx.app)
                .post('/api/shifts/open')
                .set(ctx.headers.kasirHeader())
                .send({ opening_cash: 200000, notes: 'Shift Pagi' });
            expect(openRes.status).toBe(201);
            expect(openRes.body.status).toBe('open');
            const shiftId = openRes.body.id;

            // Duplicate open shift -> 409
            expect((await request(ctx.app).post('/api/shifts/open').set(ctx.headers.kasirHeader()).send({ opening_cash: 100000 })).status).toBe(409);

            // Auto-link transactions to open shift (1 tunai + 1 qris)
            const cashTrx = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.kasirHeader())
                .send({
                    payment_method: 'tunai',
                    paid_amount: 50000,
                    items: [{ name: 'Print Warna', type: 'jasa', qty: 1, unit_price: 30000 }]
                });
            expect(cashTrx.status).toBe(201);
            expect(cashTrx.body.shift_id).toBe(shiftId);

            const qrisTrx = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.kasirHeader())
                .send({
                    payment_method: 'qris',
                    paid_amount: 45000,
                    items: [{ name: 'Design Express', type: 'jasa', qty: 1, unit_price: 45000 }]
                });
            expect(qrisTrx.status).toBe(201);
            expect(qrisTrx.body.shift_id).toBe(shiftId);

            // Check live summary via /current and /:id/summary
            const curRes = await request(ctx.app).get('/api/shifts/current').set(ctx.headers.kasirHeader());
            expect(curRes.status).toBe(200);
            expect(curRes.body.id).toBe(shiftId);
            expect(curRes.body.cash_sales).toBe(30000);
            expect(curRes.body.non_cash_sales).toBe(45000);
            expect(curRes.body.expected_cash).toBe(230000);
            expect(curRes.body.transaction_count).toBe(2);

            const sumRes = await request(ctx.app).get(`/api/shifts/${shiftId}/summary`).set(ctx.headers.adminHeader());
            expect(sumRes.status).toBe(200);
            expect(sumRes.body.sales_by_method.tunai.collected).toBe(30000);
            expect(sumRes.body.sales_by_method.qris.collected).toBe(45000);

            // Negative closing_cash -> 400
            expect((await request(ctx.app).post('/api/shifts/close').set(ctx.headers.kasirHeader()).send({ closing_cash: -1 })).status).toBe(400);

            // Close shift with 225000 -> discrepancy = -5000
            const closeRes = await request(ctx.app)
                .post('/api/shifts/close')
                .set(ctx.headers.kasirHeader())
                .send({ closing_cash: 225000, notes: 'Selisih 5rb' });
            expect(closeRes.status).toBe(200);
            expect(closeRes.body.status).toBe('closed');
            expect(closeRes.body.expected_cash).toBe(230000);
            expect(closeRes.body.discrepancy).toBe(-5000);

            // Double close -> 409
            expect((await request(ctx.app).post('/api/shifts/close').set(ctx.headers.kasirHeader()).send({ shift_id: shiftId, closing_cash: 225000 })).status).toBe(409);
        });

        it('remediation 8 & 9: enforces shift_id ownership on POST /transactions and preserves closed shift expected_cash/discrepancy after post-close debt payment', async () => {
            // Admin opens a shift
            const adminOpen = await request(ctx.app)
                .post('/api/shifts/open')
                .set(ctx.headers.adminHeader())
                .send({ opening_cash: 50000 });
            expect(adminOpen.status).toBe(201);
            const adminShiftId = adminOpen.body.id;

            // Kasir cannot attach transaction to Admin's shift_id -> 403
            const crossShift = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.kasirHeader())
                .send({
                    shift_id: adminShiftId,
                    paid_amount: 10000,
                    items: [{ name: 'Jasa Cross Shift', type: 'jasa', qty: 1, unit_price: 10000 }]
                });
            expect(crossShift.status).toBe(403);

            // Close admin shift cleanly first
            await request(ctx.app)
                .post('/api/shifts/close')
                .set(ctx.headers.adminHeader())
                .send({ shift_id: adminShiftId, closing_cash: 50000 });

            // Kasir opens shift, records partial debt transaction (total 20000, paid 5000 tunai), closes with 105000
            const kasirOpen = await request(ctx.app)
                .post('/api/shifts/open')
                .set(ctx.headers.kasirHeader())
                .send({ opening_cash: 100000 });
            expect(kasirOpen.status).toBe(201);
            const kasirShiftId = kasirOpen.body.id;

            const debtTrx = await request(ctx.app)
                .post('/api/transactions')
                .set(ctx.headers.kasirHeader())
                .send({
                    shift_id: kasirShiftId,
                    payment_method: 'tunai',
                    paid_amount: 5000,
                    status: 'debt',
                    items: [{ name: 'Jasa Hutang Shift', type: 'jasa', qty: 1, unit_price: 20000 }]
                });
            expect(debtTrx.status).toBe(201);

            const kasirClose = await request(ctx.app)
                .post('/api/shifts/close')
                .set(ctx.headers.kasirHeader())
                .send({ shift_id: kasirShiftId, closing_cash: 105000 });
            expect(kasirClose.status).toBe(200);
            expect(kasirClose.body.expected_cash).toBe(105000);
            expect(kasirClose.body.discrepancy).toBe(0);

            // Later settle remaining 15000 via PUT /:id/pay
            const settleRes = await request(ctx.app)
                .put(`/api/transactions/${debtTrx.body.id}/pay`)
                .set(ctx.headers.kasirHeader())
                .send({ paidAmount: 15000, paymentMethod: 'tunai' });
            expect(settleRes.status).toBe(200);

            // GET /api/shifts/:id/summary must preserve persisted expected_cash=105000 & discrepancy=0
            const sumAfter = await request(ctx.app)
                .get(`/api/shifts/${kasirShiftId}/summary`)
                .set(ctx.headers.adminHeader());
            expect(sumAfter.status).toBe(200);
            expect(sumAfter.body.expected_cash).toBe(105000);
            expect(sumAfter.body.discrepancy).toBe(0);
            expect(sumAfter.body.live_summary.expected_cash).toBe(120000);
        });
    });

    // ─── Suite 4: M1 Carry-Forward Hardening Regressions ────────────────────────
    describe('4. M1 Carry-Forward Hardening Regressions', () => {
        it('rejects array/object/boolean numeric coercion bypasses across products, materials, purchases, and pricing', async () => {
            // Products: [] and ["25"] rejected with 400
            expect((await request(ctx.app).post('/api/products').set(ctx.headers.adminHeader()).send({
                code: 'M1CF-1', name: 'Prod Bad', sellPrice: []
            })).status).toBe(400);
            expect((await request(ctx.app).post('/api/products').set(ctx.headers.adminHeader()).send({
                code: 'M1CF-2', name: 'Prod Bad 2', stock: ['25']
            })).status).toBe(400);

            // Products import: object code rejected, numeric code accepted
            expect((await request(ctx.app).post('/api/products/import').set(ctx.headers.adminHeader()).send({
                items: [{ code: { evil: 1 }, name: 'Bad Code' }]
            })).status).toBe(400);
            expect((await request(ctx.app).post('/api/products/import').set(ctx.headers.adminHeader()).send({
                items: [{ code: 12345, name: 'Numeric Code Product', sellPrice: 2000 }]
            })).status).toBe(200);

            // Materials: [] rejected with 400
            expect((await request(ctx.app).post('/api/materials').set(ctx.headers.adminHeader()).send({
                nama_bahan: 'Bad Mat', kategori: 'digital', satuan: 'm2', harga_jual: []
            })).status).toBe(400);

            // Pricing: ["25"] rejected with 400
            expect((await request(ctx.app).post('/api/pricing/calculate').set(ctx.headers.kasirHeader()).send({
                product_id: 'prod-m2a-tier', quantity: ['25']
            })).status).toBe(400);

            // Purchases: [] rejected with 400
            expect((await request(ctx.app).post('/api/purchases').set(ctx.headers.adminHeader()).send({
                total_amount: [],
                items: [{ type: 'product', id: 'prod-m2a-atk', name: 'Pulpen', qty: 1, cost: 1000, subtotal: 1000 }]
            })).status).toBe(400);
        });

        it('rejects non-ISO/invalid purchase dates with 400 and normalizes valid ISO-8601 dates to WIB', async () => {
            for (const badDate of ['999', '12/01/2026', '2026-02-30', 12345, []]) {
                const res = await request(ctx.app)
                    .post('/api/purchases')
                    .set(ctx.headers.adminHeader())
                    .send({
                        date: badDate,
                        total_amount: 5000,
                        items: [{ type: 'product', id: 'prod-m2a-atk', name: 'Pulpen', qty: 1, cost: 5000, subtotal: 5000 }]
                    });
                expect(res.status).toBe(400);
            }

            const isoRes = await request(ctx.app)
                .post('/api/purchases')
                .set(ctx.headers.adminHeader())
                .send({
                    date: '2026-12-01T15:30:00Z',
                    total_amount: 5000,
                    payment_status: 'hutang',
                    items: [{ type: 'product', id: 'prod-m2a-atk', name: 'Pulpen', qty: 1, cost: 5000, subtotal: 5000 }]
                });
            expect(isoRes.status).toBe(201);

            const [purRows] = await ctx.db.query('SELECT date FROM purchases WHERE id = ?', [isoRes.body.id]);
            expect(purRows[0].date).toBe('2026-12-01 22:30:00');
        });

        it('returns 404 when updating a soft-deleted material (is_active = 0)', async () => {
            const matDelId = 'mat-m2a-softdel';
            await ctx.db.query(
                `INSERT INTO materials (id, nama_bahan, kategori, satuan, is_active)
                 VALUES (?, 'Bahan Dihapus', 'atk', 'pcs', 0)`,
                [matDelId]
            );

            const res = await request(ctx.app)
                .put(`/api/materials/${matDelId}`)
                .set(ctx.headers.adminHeader())
                .send({
                    nama_bahan: 'Bahan Dihapus Update',
                    kategori: 'atk',
                    satuan: 'pcs',
                    harga_modal: 1000,
                    harga_jual: 2000
                });
            expect(res.status).toBe(404);
        });

        it('runs post-commit checkCriticalStock on stock opname cleanly and rejects >5MB Multer uploads with 413 JSON', async () => {
            const opnameRes = await request(ctx.app)
                .post('/api/products/prod-m2a-atk/opname')
                .set(ctx.headers.adminHeader())
                .send({ actualStock: 1, notes: 'Critical stock trigger check' });
            expect(opnameRes.status).toBe(200);

            const oversizedBuf = Buffer.alloc(5 * 1024 * 1024 + 1024, 0x41);
            const uploadProdRes = await request(ctx.app)
                .post('/api/products')
                .set(ctx.headers.adminHeader())
                .field('code', 'BIG-IMG-1')
                .field('name', 'Oversized Product')
                .attach('image', oversizedBuf, 'oversized.png');
            expect(uploadProdRes.status).toBe(413);
            expect(uploadProdRes.body.error).toBeDefined();

            const uploadSrvRes = await request(ctx.app)
                .post('/api/service/public')
                .field('customerName', 'Budi')
                .field('phone', '08123456789')
                .field('machineInfo', 'Canon iR')
                .field('complaint', 'Paper jam')
                .attach('photo', oversizedBuf, 'oversized.jpg');
            expect(uploadSrvRes.status).toBe(413);
            expect(uploadSrvRes.body.error).toBeDefined();
        });
    });
});
