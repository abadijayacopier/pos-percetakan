const request = require('supertest');
const { createTestApp } = require('./helpers/testApp');

describe('M1-C: Operational CRUD, RBAC, Validation & Dialect Fixes', () => {
    let ctx;

    beforeAll(async () => {
        ctx = await createTestApp();

        // Seed shared fixtures: customer, sparepart product, DP task, printing order/item/production_status, transactions
        await ctx.db.query(
            `INSERT INTO customers (id, name, phone, address, type, total_trx, total_spend)
             VALUES (?, ?, ?, ?, ?, ?, ?)`,
            ['cust-m1c-1', 'Budi Santoso', '081234567890', 'Jl. Merdeka 10', 'regular', 0, 0]
        );

        await ctx.db.query(
            `INSERT INTO products (id, code, name, buy_price, sell_price, stock, min_stock, unit, type, is_deleted)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
            ['prod-sp-1', 'SP-001', 'Drum Unit Canon', 100000, 150000, 10, 2, 'pcs', 'barang']
        );
        await ctx.db.query(
            `INSERT INTO products (id, code, name, buy_price, sell_price, stock, min_stock, unit, type, is_deleted)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
            ['prod-sp-2', 'SP-002', 'Fuser Film', 50000, 80000, 1, 1, 'pcs', 'barang']
        );

        await ctx.db.query(
            `INSERT INTO dp_tasks (id, status, customerName, customerId, title, material_name, dimensions_w, dimensions_h, pesan_desainer, qty)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            ['dpt-m1c-1', 'menunggu_desain', 'Budi Santoso', 'cust-m1c-1', 'Spanduk Promo', 'Flexi 280gr', 3, 1, 'Buat warna cerah', 2]
        );
        await ctx.db.query(
            `INSERT INTO dp_tasks (id, status, customerName, customerId, title, material_name, dimensions_w, dimensions_h, pesan_desainer, qty)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            ['dpt-m1c-2', 'menunggu_desain', 'Budi Santoso', 'cust-m1c-1', 'X-Banner Toko', 'Albatros', 0.6, 1.6, 'Font tebal', 1]
        );

        await ctx.db.query(
            `INSERT INTO orders (id, order_number, customer_id, customer_name, user_id, total_harga)
             VALUES (?, ?, ?, ?, ?, ?)`,
            ['ord-m1c-1', 'ORD-M1C-001', 'cust-m1c-1', 'Budi Santoso', 'u3', 200000]
        );
        await ctx.db.query(
            `INSERT INTO order_items (id, order_id, layanan, nama_item, quantity, harga_satuan, design_cost, subtotal)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
            ['oi-m1c-1', 'ord-m1c-1', 'digital', 'Backdrop 3x2', 1, 200000, 0, 200000]
        );
        await ctx.db.query(
            `INSERT INTO production_status (order_item_id, status) VALUES (?, ?)`,
            ['oi-m1c-1', 'menunggu']
        );

        await ctx.db.query(
            `INSERT INTO transactions (id, invoice_no, date, customer_id, customer_name, user_id, user_name, type, subtotal, discount, total, paid, change_amount, payment_type, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            ['trx-m1c-1', 'INV-M1C-001', '2026-12-06 10:00:00', 'cust-m1c-1', 'Budi Santoso', 'u2', 'Kasir Depan', 'pos', 100000, 0, 100000, 0, 0, 'tunai', 'debt']
        );
        await ctx.db.query(
            `INSERT INTO transactions (id, invoice_no, date, customer_id, customer_name, user_id, user_name, type, subtotal, discount, total, paid, change_amount, payment_type, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            ['trx-m1c-2', 'INV-M1C-002', '2026-12-06 11:00:00', 'cust-m1c-1', 'Budi Santoso', 'u2', 'Kasir Depan', 'pos', 50000, 0, 50000, 50000, 0, 'tunai', 'paid']
        );
    });

    afterAll(async () => {
        if (ctx) {
            await ctx.teardown();
        }
    });

    // ─── Suite 1: Service Orders CRUD, Stock, Public Ticket & Security ─────────────
    describe('1. Service Orders CRUD, Stock & Public Ticket', () => {
        let createdServiceId;

        it('enforces authentication and RBAC across service endpoints and removes debug-db', async () => {
            const unauthList = await request(ctx.app).get('/api/service');
            expect(unauthList.status).toBe(401);

            const unauthCreate = await request(ctx.app).post('/api/service').send({});
            expect(unauthCreate.status).toBe(401);

            const debugRes = await request(ctx.app)
                .get('/api/service/debug-db')
                .set(ctx.headers.adminHeader());
            expect([404, 400]).toContain(debugRes.status); // debug-db removed -> hits /:id with 404

            const desCreate = await request(ctx.app)
                .post('/api/service')
                .set(ctx.headers.designerHeader())
                .send({ customerName: 'X', machineInfo: 'Canon', complaint: 'Macet' });
            expect(desCreate.status).toBe(403);

            const opUpdate = await request(ctx.app)
                .put('/api/service/1')
                .set(ctx.headers.operatorHeader())
                .send({ status: 'pengerjaan' });
            expect(opUpdate.status).toBe(403);

            const tekPay = await request(ctx.app)
                .post('/api/service/1/pay')
                .set(ctx.headers.teknisiHeader())
                .send({ totalCost: 50000 });
            expect(tekPay.status).toBe(403);

            const tekDelete = await request(ctx.app)
                .delete('/api/service/1')
                .set(ctx.headers.teknisiHeader());
            expect(tekDelete.status).toBe(403);

            const kasirDelete = await request(ctx.app)
                .delete('/api/service/1')
                .set(ctx.headers.kasirHeader());
            expect(kasirDelete.status).toBe(403);
        });

        it('rejects invalid service creation payloads with 400 Zod validation errors', async () => {
            const missingFields = await request(ctx.app)
                .post('/api/service')
                .set(ctx.headers.teknisiHeader())
                .send({ phone: '08123' });
            expect(missingFields.status).toBe(400);
            expect(missingFields.body.error).toBe('Validasi gagal');
            expect(Array.isArray(missingFields.body.details)).toBe(true);

            const negativeLabor = await request(ctx.app)
                .post('/api/service')
                .set(ctx.headers.teknisiHeader())
                .send({
                    customerName: 'Budi',
                    machineInfo: 'Canon iR 4225',
                    complaint: 'Paper jam',
                    laborCost: -5000
                });
            expect(negativeLabor.status).toBe(400);

            const badQty = await request(ctx.app)
                .post('/api/service')
                .set(ctx.headers.teknisiHeader())
                .send({
                    customerName: 'Budi',
                    machineInfo: 'Canon iR 4225',
                    complaint: 'Paper jam',
                    spareparts: [{ productId: 'prod-sp-1', name: 'Drum', qty: 0, price: 150000 }]
                });
            expect(badQty.status).toBe(400);
        });

        it('creates a service ticket with sparepart deduction, enforces duplicate serviceNo 409, and fetches details', async () => {
            const createRes = await request(ctx.app)
                .post('/api/service')
                .set(ctx.headers.teknisiHeader())
                .send({
                    serviceNo: 'SRV-M1C-001',
                    customerId: 'cust-m1c-1',
                    customerName: 'Budi Santoso',
                    phone: '081234567890',
                    machineInfo: 'Canon iR-ADV 4225',
                    serialNo: 'SN-4225-99',
                    complaint: 'Hasil cetak bergaris',
                    laborCost: '75000',
                    dpAmount: '25000',
                    spareparts: [
                        { productId: 'prod-sp-1', name: 'Drum Unit Canon', qty: 2, price: 150000 }
                    ]
                });
            expect(createRes.status).toBe(201);
            expect(createRes.body.id).toBeTruthy();
            expect(createRes.body.serviceNo).toBe('SRV-M1C-001');
            createdServiceId = createRes.body.id;

            // Verify stock decremented, stock movement logged, total_cost = 75000 + 300000 = 375000, customer total_trx++
            const [prodRows] = await ctx.db.query('SELECT stock FROM products WHERE id = ?', ['prod-sp-1']);
            expect(prodRows[0].stock).toBe(8);

            const [smRows] = await ctx.db.query('SELECT type, qty FROM stock_movements WHERE product_id = ? AND reference = ?', ['prod-sp-1', `SRV-${createdServiceId}`]);
            expect(smRows).toHaveLength(1);
            expect(smRows[0]).toEqual({ type: 'out', qty: 2 });

            const [custRows] = await ctx.db.query('SELECT total_trx FROM customers WHERE id = ?', ['cust-m1c-1']);
            expect(custRows[0].total_trx).toBe(1);

            // Duplicate serviceNo -> 409
            const dupRes = await request(ctx.app)
                .post('/api/service')
                .set(ctx.headers.kasirHeader())
                .send({
                    serviceNo: 'SRV-M1C-001',
                    customerName: 'Lain',
                    machineInfo: 'Epson L3210',
                    complaint: 'Tinta macet'
                });
            expect(dupRes.status).toBe(409);

            // GET list & detail
            const listRes = await request(ctx.app).get('/api/service').set(ctx.headers.teknisiHeader());
            expect(listRes.status).toBe(200);
            expect(listRes.body.some((s) => s.id === createdServiceId && 'updatedAt' in s)).toBe(true);

            const detailRes = await request(ctx.app).get(`/api/service/${createdServiceId}`).set(ctx.headers.teknisiHeader());
            expect(detailRes.status).toBe(200);
            expect(detailRes.body.totalCost).toBe(375000);
            expect(detailRes.body.spareparts).toHaveLength(1);
            expect(detailRes.body.spareparts[0].productId).toBe('prod-sp-1');
            expect(detailRes.body.spareparts[0].subtotal).toBe(300000);

            const missingDetail = await request(ctx.app).get('/api/service/999999').set(ctx.headers.teknisiHeader());
            expect(missingDetail.status).toBe(404);
        });

        it('preserves existing columns on partial PUT /:id { status } and recalculates on full spareparts swap', async () => {
            // Partial update as used by TechnicianDashboardPage
            const partialPut = await request(ctx.app)
                .put(`/api/service/${createdServiceId}`)
                .set(ctx.headers.teknisiHeader())
                .send({ status: 'pengerjaan' });
            expect(partialPut.status).toBe(200);

            const [afterPartial] = await ctx.db.query('SELECT * FROM service_orders WHERE id = ?', [createdServiceId]);
            expect(afterPartial[0].status).toBe('pengerjaan');
            expect(afterPartial[0].customer_name).toBe('Budi Santoso');
            expect(afterPartial[0].machine_info).toBe('Canon iR-ADV 4225');
            expect(afterPartial[0].labor_cost).toBe(75000);
            expect(afterPartial[0].total_cost).toBe(375000);

            // Full update swapping spareparts (restores prod-sp-1 +2 -> 10, deducts prod-sp-2 -3 clamped via MAX(0, 1-3)=0)
            const fullPut = await request(ctx.app)
                .put(`/api/service/${createdServiceId}`)
                .set(ctx.headers.teknisiHeader())
                .send({
                    diagnosis: 'Ganti fuser film',
                    laborCost: 100000,
                    spareparts: [{ productId: 'prod-sp-2', name: 'Fuser Film', qty: 3, price: 80000 }]
                });
            expect(fullPut.status).toBe(200);
            expect(fullPut.body.totalCost).toBe(340000);

            const [sp1] = await ctx.db.query('SELECT stock FROM products WHERE id = ?', ['prod-sp-1']);
            expect(sp1[0].stock).toBe(10);
            const [sp2] = await ctx.db.query('SELECT stock FROM products WHERE id = ?', ['prod-sp-2']);
            expect(sp2[0].stock).toBe(0);

            const missingPut = await request(ctx.app)
                .put('/api/service/999999')
                .set(ctx.headers.teknisiHeader())
                .send({ status: 'selesai' });
            expect(missingPut.status).toBe(404);
        });

        it('updates status via PATCH /:id/status, processes payment via POST /:id/pay, and deletes via DELETE /:id', async () => {
            const badPatch = await request(ctx.app)
                .patch(`/api/service/${createdServiceId}/status`)
                .set(ctx.headers.teknisiHeader())
                .send({ status: 'status_ngawur' });
            expect(badPatch.status).toBe(400);

            const okPatch = await request(ctx.app)
                .patch(`/api/service/${createdServiceId}/status`)
                .set(ctx.headers.teknisiHeader())
                .send({ status: 'selesai' });
            expect(okPatch.status).toBe(200);

            const missingPatch = await request(ctx.app)
                .patch('/api/service/999999/status')
                .set(ctx.headers.teknisiHeader())
                .send({ status: 'selesai' });
            expect(missingPatch.status).toBe(404);

            // Pay validation & execution
            const badPay = await request(ctx.app)
                .post(`/api/service/${createdServiceId}/pay`)
                .set(ctx.headers.kasirHeader())
                .send({ totalCost: 0 });
            expect(badPay.status).toBe(400);

            const missingPay = await request(ctx.app)
                .post('/api/service/999999/pay')
                .set(ctx.headers.kasirHeader())
                .send({ totalCost: 100000 });
            expect(missingPay.status).toBe(404);

            const okPay = await request(ctx.app)
                .post(`/api/service/${createdServiceId}/pay`)
                .set(ctx.headers.kasirHeader())
                .send({ serviceNo: 'SRV-M1C-001', totalCost: 340000 });
            expect(okPay.status).toBe(200);

            const doublePay = await request(ctx.app)
                .post(`/api/service/${createdServiceId}/pay`)
                .set(ctx.headers.kasirHeader())
                .send({ totalCost: 340000 });
            expect(doublePay.status).toBe(409);

            const [cfRows] = await ctx.db.query("SELECT * FROM cash_flow WHERE category = 'Service Mesin' AND reference_id = ?", [String(createdServiceId)]);
            expect(cfRows).toHaveLength(1);
            expect(cfRows[0].amount).toBe(340000);

            const [custRows] = await ctx.db.query('SELECT total_spend FROM customers WHERE id = ?', ['cust-m1c-1']);
            expect(custRows[0].total_spend).toBe(340000);

            // DELETE restores sparepart stock via product_id (no SQLITE_ERROR!)
            const delRes = await request(ctx.app)
                .delete(`/api/service/${createdServiceId}`)
                .set(ctx.headers.adminHeader());
            expect(delRes.status).toBe(200);

            const [sp2AfterDel] = await ctx.db.query('SELECT stock FROM products WHERE id = ?', ['prod-sp-2']);
            expect(sp2AfterDel[0].stock).toBe(3);

            const delAgain = await request(ctx.app)
                .delete(`/api/service/${createdServiceId}`)
                .set(ctx.headers.adminHeader());
            expect(delAgain.status).toBe(404);
        });

        it('accepts unauthenticated POST /api/service/public in standalone mode using model or machineInfo', async () => {
            const badPublic = await request(ctx.app)
                .post('/api/service/public')
                .send({ customerName: 'Tamu' });
            expect(badPublic.status).toBe(400);

            const pub1 = await request(ctx.app)
                .post('/api/service/public')
                .send({
                    customerName: 'Andi Landing',
                    phone: '08199887766',
                    model: 'Canon iR 3245',
                    address: 'Jl. Sudirman',
                    complaint: 'Error E000'
                });
            expect(pub1.status).toBe(201);
            expect(pub1.body.serviceNo).toMatch(/^SRV-\d{8}-0001$/);

            const pub2 = await request(ctx.app)
                .post('/api/service/public')
                .send({
                    customerName: 'Siti Landing',
                    phone: '08199887755',
                    machineInfo: 'Epson L1800',
                    complaint: 'Head mampet'
                });
            expect(pub2.status).toBe(201);
            expect(pub2.body.serviceNo).toMatch(/^SRV-\d{8}-0002$/);

            // Regression: custom non-numeric suffix SRV-YYYYMMDD-CUSTOM must NOT reset daily counter to 0001 (409)
            const now = new Date();
            const dateStr = now.getFullYear() + String(now.getMonth() + 1).padStart(2, '0') + String(now.getDate()).padStart(2, '0');
            const customSrv = await request(ctx.app)
                .post('/api/service')
                .set(ctx.headers.teknisiHeader())
                .send({
                    serviceNo: `SRV-${dateStr}-CUSTOM`,
                    customerName: 'Pelanggan Custom',
                    machineInfo: 'Canon iR 4570',
                    complaint: 'Maintenance'
                });
            expect(customSrv.status).toBe(201);

            const autoAfterCustom = await request(ctx.app)
                .post('/api/service')
                .set(ctx.headers.teknisiHeader())
                .send({
                    customerName: 'Pelanggan Auto',
                    machineInfo: 'Canon iR 4570',
                    complaint: 'Pemanas error'
                });
            expect(autoAfterCustom.status).toBe(201);
            expect(autoAfterCustom.body.serviceNo).toBe(`SRV-${dateStr}-0003`);

            const pubAfterCustom = await request(ctx.app)
                .post('/api/service/public')
                .send({
                    customerName: 'Publik Auto',
                    phone: '08199887744',
                    machineInfo: 'Epson L3210',
                    complaint: 'Kertas nyangkut'
                });
            expect(pubAfterCustom.status).toBe(201);
            expect(pubAfterCustom.body.serviceNo).toBe(`SRV-${dateStr}-0004`);

            // Regression: strict numeric validation rejects booleans/arrays in service schemas
            expect((await request(ctx.app).post('/api/service').set(ctx.headers.teknisiHeader()).send({
                customerName: 'Bad Type',
                machineInfo: 'Canon',
                complaint: 'Test',
                laborCost: true
            })).status).toBe(400);
            expect((await request(ctx.app).post(`/api/service/${autoAfterCustom.body.id}/pay`).set(ctx.headers.kasirHeader()).send({
                totalCost: [50000]
            })).status).toBe(400);
        });
    });

    // ─── Suite 2: Employees & Payroll CRUD, Loans & RBAC ──────────────────────────
    describe('2. Employees & Payroll CRUD, Loans & RBAC', () => {
        let empId;
        let emp2Id;
        let slipId;

        it('enforces auth and RBAC on employees and payroll endpoints', async () => {
            expect((await request(ctx.app).get('/api/employees')).status).toBe(401);
            expect((await request(ctx.app).get('/api/payroll/salaries')).status).toBe(401);

            expect((await request(ctx.app).post('/api/employees').set(ctx.headers.kasirHeader()).send({ name: 'A' })).status).toBe(403);
            expect((await request(ctx.app).post('/api/payroll/attendance').set(ctx.headers.kasirHeader()).send({ records: [] })).status).toBe(403);
            expect((await request(ctx.app).post('/api/payroll/loans').set(ctx.headers.operatorHeader()).send({})).status).toBe(403);
            expect((await request(ctx.app).post('/api/payroll/salaries/generate').set(ctx.headers.teknisiHeader()).send({ month: 12, year: 2026 })).status).toBe(403);
            expect((await request(ctx.app).post('/api/payroll/salaries/pay/1').set(ctx.headers.kasirHeader()).send({})).status).toBe(403);
            expect((await request(ctx.app).delete('/api/payroll/salaries/1').set(ctx.headers.designerHeader())).status).toBe(403);
        });

        it('performs full Employees CRUD and preserves is_active when omitted on PUT', async () => {
            const badEmp = await request(ctx.app)
                .post('/api/employees')
                .set(ctx.headers.adminHeader())
                .send({ name: '', base_salary: -100 });
            expect(badEmp.status).toBe(400);

            const createEmp1 = await request(ctx.app)
                .post('/api/employees')
                .set(ctx.headers.adminHeader())
                .send({
                    name: 'Rudi Karyawan',
                    nik: 'EMP-001',
                    position: 'Operator Mesin',
                    salary_type: 'monthly',
                    base_salary: '3000000'
                });
            expect(createEmp1.status).toBe(201);
            empId = createEmp1.body.id;

            const createEmp2 = await request(ctx.app)
                .post('/api/employees')
                .set(ctx.headers.adminHeader())
                .send({
                    name: 'Dewi Nonaktif',
                    salary_type: 'monthly',
                    base_salary: 2500000
                });
            expect(createEmp2.status).toBe(201);
            emp2Id = createEmp2.body.id;

            // PUT without isActive must keep is_active = 1
            const putEmp1 = await request(ctx.app)
                .put(`/api/employees/${empId}`)
                .set(ctx.headers.adminHeader())
                .send({ position: 'Senior Operator' });
            expect(putEmp1.status).toBe(200);

            const listEmp = await request(ctx.app).get('/api/employees').set(ctx.headers.adminHeader());
            expect(listEmp.status).toBe(200);
            const found1 = listEmp.body.find((e) => e.id === empId);
            expect(found1.isActive).toBe(true);
            expect(found1.position).toBe('Senior Operator');

            expect((await request(ctx.app).put('/api/employees/missing-emp').set(ctx.headers.adminHeader()).send({ name: 'X' })).status).toBe(404);

            // Delete emp2 so only active emp1 gets salary slip
            expect((await request(ctx.app).delete(`/api/employees/${emp2Id}`).set(ctx.headers.adminHeader())).status).toBe(200);
            expect((await request(ctx.app).delete(`/api/employees/${emp2Id}`).set(ctx.headers.adminHeader())).status).toBe(404);
        });

        it('records attendance and loans, generates draft salary slips, coerces numeric strings on pay, deducts loans FIFO, and locks paid slips', async () => {
            // Attendance
            expect((await request(ctx.app).post('/api/payroll/attendance').set(ctx.headers.operatorHeader()).send({ records: [] })).status).toBe(400);
            const attRes = await request(ctx.app)
                .post('/api/payroll/attendance')
                .set(ctx.headers.operatorHeader())
                .send({
                    records: [{
                        employee_id: empId,
                        date: '2026-12-01',
                        work_hours: '8.5',
                        notes: 'Masuk tepat waktu'
                    }]
                });
            expect(attRes.status).toBe(201);

            const getAtt = await request(ctx.app).get(`/api/payroll/attendance?employee_id=${empId}`).set(ctx.headers.adminHeader());
            expect(getAtt.status).toBe(200);
            expect(getAtt.body).toHaveLength(1);

            // Loans
            expect((await request(ctx.app).post('/api/payroll/loans').set(ctx.headers.adminHeader()).send({ employee_id: empId, amount: 0, date: '2026-12-01' })).status).toBe(400);
            expect((await request(ctx.app).post('/api/payroll/loans').set(ctx.headers.adminHeader()).send({ employee_id: 'no-such-emp', amount: 100000, date: '2026-12-01' })).status).toBe(404);

            const loanRes = await request(ctx.app)
                .post('/api/payroll/loans')
                .set(ctx.headers.adminHeader())
                .send({ employee_id: empId, amount: '500000', date: '2026-12-02', description: 'Kasbon awal bulan' });
            expect(loanRes.status).toBe(201);

            // Generate salaries (verifies `let generatedCount` fix!)
            expect((await request(ctx.app).post('/api/payroll/salaries/generate').set(ctx.headers.adminHeader()).send({ month: 13, year: 2026 })).status).toBe(400);

            const genRes = await request(ctx.app)
                .post('/api/payroll/salaries/generate')
                .set(ctx.headers.adminHeader())
                .send({ month: 12, year: 2026 });
            expect(genRes.status).toBe(200);
            expect(genRes.body.generatedCount).toBe(1);

            // Re-run idempotent -> 0 new slips
            const genAgain = await request(ctx.app)
                .post('/api/payroll/salaries/generate')
                .set(ctx.headers.adminHeader())
                .send({ month: 12, year: 2026 });
            expect(genAgain.status).toBe(200);
            expect(genAgain.body.generatedCount).toBe(0);

            const salariesRes = await request(ctx.app).get('/api/payroll/salaries?month=12&year=2026').set(ctx.headers.adminHeader());
            expect(salariesRes.status).toBe(200);
            expect(salariesRes.body).toHaveLength(1);
            slipId = salariesRes.body[0].id;

            // Update draft slip with string numbers (no string concatenation!)
            const updateDraft = await request(ctx.app)
                .put(`/api/payroll/salaries/${slipId}`)
                .set(ctx.headers.adminHeader())
                .send({ base_processing_salary: '3000000', attendance_bonus: '100000' });
            expect(updateDraft.status).toBe(200);
            expect(updateDraft.body.net_salary).toBe(3100000);

            // Regression: PUT /salaries/:id must reject status='paid' bypass (400) and reject boolean/array coercion
            const bypassPaid = await request(ctx.app)
                .put(`/api/payroll/salaries/${slipId}`)
                .set(ctx.headers.adminHeader())
                .send({ status: 'paid' });
            expect(bypassPaid.status).toBe(400);
            expect(bypassPaid.body.error).toBe('Validasi gagal');

            expect((await request(ctx.app).put(`/api/payroll/salaries/${slipId}`).set(ctx.headers.adminHeader()).send({ attendance_bonus: true })).status).toBe(400);
            expect((await request(ctx.app).post('/api/payroll/loans').set(ctx.headers.adminHeader()).send({ employee_id: empId, amount: [50000], date: '2026-12-02' })).status).toBe(400);
            expect((await request(ctx.app).post('/api/employees').set(ctx.headers.adminHeader()).send({ name: 'Bad Salary', base_salary: true })).status).toBe(400);

            // Pay slip with string numbers: 3000000 + 50000 + 25000 - 200000 - 0 = 2875000
            const paySlip = await request(ctx.app)
                .post(`/api/payroll/salaries/pay/${slipId}`)
                .set(ctx.headers.adminHeader())
                .send({
                    attendance_bonus: '50000',
                    overtime_pay: '25000',
                    loan_deduction: '200000',
                    other_deductions: '0'
                });
            expect(paySlip.status).toBe(200);
            expect(paySlip.body.net_salary).toBe(2875000);

            // Verify loan partially paid (500000 - 200000 = 300000) and cash_flow inserted
            const [loanRows] = await ctx.db.query('SELECT remaining_amount, status FROM employee_loans WHERE id = ?', [loanRes.body.id]);
            expect(loanRows[0]).toEqual({ remaining_amount: 300000, status: 'partially_paid' });

            const [cfRows] = await ctx.db.query("SELECT amount FROM cash_flow WHERE reference_id = ? AND category = 'Gaji Karyawan'", [slipId]);
            expect(cfRows).toHaveLength(1);
            expect(cfRows[0].amount).toBe(2875000);

            // Double pay, edit paid slip, delete paid slip -> all 409
            expect((await request(ctx.app).post(`/api/payroll/salaries/pay/${slipId}`).set(ctx.headers.adminHeader()).send({})).status).toBe(409);
            expect((await request(ctx.app).put(`/api/payroll/salaries/${slipId}`).set(ctx.headers.adminHeader()).send({ attendance_bonus: 1 })).status).toBe(409);
            expect((await request(ctx.app).delete(`/api/payroll/salaries/${slipId}`).set(ctx.headers.adminHeader())).status).toBe(409);

            // Draft slip delete works
            const genJan = await request(ctx.app)
                .post('/api/payroll/salaries/generate')
                .set(ctx.headers.adminHeader())
                .send({ month: 1, year: 2027 });
            expect(genJan.status).toBe(200);
            const janSlips = await request(ctx.app).get('/api/payroll/salaries?month=1&year=2027').set(ctx.headers.adminHeader());
            expect((await request(ctx.app).delete(`/api/payroll/salaries/${janSlips.body[0].id}`).set(ctx.headers.adminHeader())).status).toBe(200);
            expect((await request(ctx.app).delete(`/api/payroll/salaries/${janSlips.body[0].id}`).set(ctx.headers.adminHeader())).status).toBe(404);
        });
    });

    // ─── Suite 3: SPK Workflow, Payments, Handover & RBAC ─────────────────────────
    describe('3. SPK Workflow, Payments, Handover & RBAC', () => {
        let spkId1;
        let spkId2;

        it('enforces RBAC on SPK creation, finalize, pay, handover, and DELETE', async () => {
            expect((await request(ctx.app).get('/api/spk')).status).toBe(401);
            expect((await request(ctx.app).post('/api/spk').set(ctx.headers.teknisiHeader()).send({})).status).toBe(403);
            expect((await request(ctx.app).post('/api/spk').set(ctx.headers.designerHeader()).send({})).status).toBe(403);
            expect((await request(ctx.app).patch('/api/spk/no-id/finalize').set(ctx.headers.operatorHeader()).send({})).status).toBe(403);
            expect((await request(ctx.app).post('/api/spk/no-id/pay').set(ctx.headers.teknisiHeader()).send({ amount: 1000 })).status).toBe(403);
            expect((await request(ctx.app).post('/api/spk/no-id/handover').set(ctx.headers.operatorHeader()).send({ received_by_name: 'A' })).status).toBe(403);

            // Non-admins cannot DELETE SPK
            expect((await request(ctx.app).delete('/api/spk/no-id').set(ctx.headers.kasirHeader())).status).toBe(403);
            expect((await request(ctx.app).delete('/api/spk/no-id').set(ctx.headers.operatorHeader())).status).toBe(403);
            expect((await request(ctx.app).delete('/api/spk/no-id').set(ctx.headers.designerHeader())).status).toBe(403);
            expect((await request(ctx.app).delete('/api/spk/no-id').set(ctx.headers.teknisiHeader())).status).toBe(403);
        });

        it('validates SPK with 400 (not 500), generates sequential spk_number on SQLite, and executes full workflow', async () => {
            const invalidSpk = await request(ctx.app)
                .post('/api/spk')
                .set(ctx.headers.operatorHeader())
                .send({ customer_name: '' });
            expect(invalidSpk.status).toBe(400);
            expect(invalidSpk.body.error).toBe('Validasi gagal');

            const create1 = await request(ctx.app)
                .post('/api/spk')
                .set(ctx.headers.operatorHeader())
                .send({
                    customer_id: 'cust-m1c-1',
                    customer_name: 'Budi Santoso',
                    product_name: 'Brosur A4 2 Sisi',
                    product_qty: '500',
                    biaya_cetak: '250000',
                    biaya_material: '100000',
                    dp_amount: '150000',
                    priority: 'Tinggi'
                });
            expect(create1.status).toBe(201);
            expect(create1.body.spk_number).toMatch(/^SPK-\d{4}-00001$/);
            spkId1 = create1.body.id;

            const create2 = await request(ctx.app)
                .post('/api/spk')
                .set(ctx.headers.kasirHeader())
                .send({
                    customer_name: 'Sari Printing',
                    product_name: 'Kartu Nama',
                    product_qty: 100,
                    biaya_cetak: 50000
                });
            expect(create2.status).toBe(201);
            expect(create2.body.spk_number).toMatch(/^SPK-\d{4}-00002$/);
            spkId2 = create2.body.id;

            const listRes = await request(ctx.app).get('/api/spk?priority=Tinggi').set(ctx.headers.kasirHeader());
            expect(listRes.status).toBe(200);
            expect(listRes.body.data.some((s) => s.id === spkId1)).toBe(true);

            const detailRes = await request(ctx.app).get(`/api/spk/${spkId1}`).set(ctx.headers.kasirHeader());
            expect(detailRes.status).toBe(200);
            expect(detailRes.body.total_biaya).toBe(350000);
            expect(detailRes.body.sisa_tagihan).toBe(200000);
            expect(detailRes.body.logs).toHaveLength(1);
            expect(detailRes.body.payments).toHaveLength(1);

            // Status update (designer allowed per DesignerDashboardPage)
            expect((await request(ctx.app).patch(`/api/spk/${spkId1}/status`).set(ctx.headers.designerHeader()).send({ status: 'InvalidStatus' })).status).toBe(400);
            expect((await request(ctx.app).patch('/api/spk/missing-spk/status').set(ctx.headers.designerHeader()).send({ status: 'Selesai' })).status).toBe(404);
            expect((await request(ctx.app).patch(`/api/spk/${spkId1}/status`).set(ctx.headers.designerHeader()).send({ status: 'Selesai' })).status).toBe(200);

            // Finalize costs
            expect((await request(ctx.app).patch(`/api/spk/${spkId1}/finalize`).set(ctx.headers.kasirHeader()).send({ biaya_cetak: -10 })).status).toBe(400);
            const finRes = await request(ctx.app)
                .patch(`/api/spk/${spkId1}/finalize`)
                .set(ctx.headers.kasirHeader())
                .send({ biaya_cetak: 300000, biaya_material: 100000, biaya_finishing: 50000 });
            expect(finRes.status).toBe(200);
            expect(finRes.body.total_biaya).toBe(450000);
            expect(finRes.body.sisa_tagihan).toBe(300000);

            // Pay via QRIS -> transitions 'Selesai' to 'Siap Diambil'
            expect((await request(ctx.app).post(`/api/spk/${spkId1}/pay`).set(ctx.headers.kasirHeader()).send({ amount: 0 })).status).toBe(400);
            expect((await request(ctx.app).post(`/api/spk/${spkId1}/pay`).set(ctx.headers.kasirHeader()).send({ amount: true })).status).toBe(400);
            expect((await request(ctx.app).post(`/api/spk/${spkId1}/pay`).set(ctx.headers.kasirHeader()).send({ amount: [5000] })).status).toBe(400);
            expect((await request(ctx.app).post('/api/spk/missing-spk/pay').set(ctx.headers.kasirHeader()).send({ amount: 10000 })).status).toBe(404);
            const payRes = await request(ctx.app)
                .post(`/api/spk/${spkId1}/pay`)
                .set(ctx.headers.kasirHeader())
                .send({ amount: '300000', method: 'QRIS', payment_type: 'Pelunasan' });
            expect(payRes.status).toBe(200);
            expect(payRes.body.sisa_tagihan).toBe(0);

            const qrisRes = await request(ctx.app).get('/api/spk/payments/qris').set(ctx.headers.kasirHeader());
            expect(qrisRes.status).toBe(200);
            expect(qrisRes.body.stats.total_amount).toBe(300000);

            // Handover
            expect((await request(ctx.app).post(`/api/spk/${spkId1}/handover`).set(ctx.headers.kasirHeader()).send({ received_by_name: '' })).status).toBe(400);
            expect((await request(ctx.app).post('/api/spk/missing-spk/handover').set(ctx.headers.kasirHeader()).send({ received_by_name: 'Budi' })).status).toBe(404);
            const hoRes = await request(ctx.app)
                .post(`/api/spk/${spkId1}/handover`)
                .set(ctx.headers.kasirHeader())
                .send({ received_by_name: 'Budi Santoso', received_by_phone: '081234567890' });
            expect(hoRes.status).toBe(200);

            const afterHo = await request(ctx.app).get(`/api/spk/${spkId1}`).set(ctx.headers.kasirHeader());
            expect(afterHo.body.status).toBe('Diambil');
            expect(afterHo.body.handover.received_by_name).toBe('Budi Santoso');

            // Admin deletes spkId2
            expect((await request(ctx.app).delete(`/api/spk/${spkId2}`).set(ctx.headers.adminHeader())).status).toBe(200);
            expect((await request(ctx.app).delete(`/api/spk/${spkId2}`).set(ctx.headers.adminHeader())).status).toBe(404);
        });
    });

    // ─── Suite 4: Designers & Design Assignments ──────────────────────────────────
    describe('4. Designers & Design Assignments', () => {
        let designerId;
        let assignmentId;

        it('enforces RBAC and handles Designer user CRUD with 409/404/400', async () => {
            expect((await request(ctx.app).get('/api/designers')).status).toBe(401);
            expect((await request(ctx.app).post('/api/designers').set(ctx.headers.operatorHeader()).send({ name: 'X', username: 'xxx', password: 'password123' })).status).toBe(403);
            expect((await request(ctx.app).post('/api/designers/assign').set(ctx.headers.kasirHeader()).send({ task_id: 'dpt-m1c-1', designer_id: 'des001' })).status).toBe(403);

            // Whitespace password rejected
            const badPass = await request(ctx.app)
                .post('/api/designers')
                .set(ctx.headers.adminHeader())
                .send({ name: 'Designer Baru', username: 'des_new', password: '      ' });
            expect(badPass.status).toBe(400);

            // Valid create
            const createDes = await request(ctx.app)
                .post('/api/designers')
                .set(ctx.headers.adminHeader())
                .send({ name: 'Designer Baru', username: 'des_new', password: 'secret123' });
            expect(createDes.status).toBe(201);
            designerId = createDes.body.id;

            // Duplicate username -> 409
            const dupDes = await request(ctx.app)
                .post('/api/designers')
                .set(ctx.headers.adminHeader())
                .send({ name: 'Designer Duplikat', username: 'des_new', password: 'secret123' });
            expect(dupDes.status).toBe(409);

            // Update & 400/404/409
            expect((await request(ctx.app).put(`/api/designers/${designerId}`).set(ctx.headers.adminHeader()).send({ name: 'Z' })).status).toBe(400);
            expect((await request(ctx.app).put('/api/designers/no-des').set(ctx.headers.adminHeader()).send({ name: 'Designer Z' })).status).toBe(404);
            expect((await request(ctx.app).put(`/api/designers/${designerId}`).set(ctx.headers.adminHeader()).send({ username: 'desainer' })).status).toBe(409);
            expect((await request(ctx.app).put(`/api/designers/${designerId}`).set(ctx.headers.adminHeader()).send({ name: 'Designer Updated' })).status).toBe(200);
        });

        it('assigns tasks, checks conflicts (409), enforces ownership on start/finish (403), and deletes assignments', async () => {
            expect((await request(ctx.app).post('/api/designers/assign').set(ctx.headers.operatorHeader()).send({ task_id: 'dpt-m1c-1', designer_id: 'missing-des' })).status).toBe(404);
            expect((await request(ctx.app).post('/api/designers/assign').set(ctx.headers.operatorHeader()).send({ task_id: 'missing-task', designer_id: 'des001' })).status).toBe(404);

            const assignRes = await request(ctx.app)
                .post('/api/designers/assign')
                .set(ctx.headers.operatorHeader())
                .send({ task_id: 'dpt-m1c-1', designer_id: 'des001' });
            expect(assignRes.status).toBe(201);
            assignmentId = assignRes.body.id;

            // Already assigned / busy -> 409
            expect((await request(ctx.app).post('/api/designers/assign').set(ctx.headers.operatorHeader()).send({ task_id: 'dpt-m1c-1', designer_id: designerId })).status).toBe(409);
            expect((await request(ctx.app).post('/api/designers/assign').set(ctx.headers.operatorHeader()).send({ task_id: 'dpt-m1c-2', designer_id: 'des001' })).status).toBe(409);

            // List shows 'sibuk'
            const listRes = await request(ctx.app).get('/api/designers').set(ctx.headers.operatorHeader());
            expect(listRes.status).toBe(200);
            const des001 = listRes.body.find((d) => d.id === 'des001');
            expect(des001.status_kerja).toBe('sibuk');

            // My tasks scoped to des001
            const myTasks = await request(ctx.app).get('/api/designers/my-tasks').set(ctx.headers.designerHeader());
            expect(myTasks.status).toBe(200);
            expect(myTasks.body.some((t) => t.id === assignmentId)).toBe(true);

            // Other designer or teknisi cannot start
            const otherDesHeader = ctx.headers.authHeader({ id: designerId, name: 'Designer Updated', username: 'des_new', role: 'desainer' });
            expect((await request(ctx.app).patch(`/api/designers/tasks/${assignmentId}/start`).set(otherDesHeader)).status).toBe(403);
            expect((await request(ctx.app).patch(`/api/designers/tasks/${assignmentId}/start`).set(ctx.headers.teknisiHeader())).status).toBe(403);

            // Finish before start -> 400
            expect((await request(ctx.app).patch(`/api/designers/tasks/${assignmentId}/finish`).set(ctx.headers.designerHeader()).send({})).status).toBe(400);

            // Start -> Finish
            expect((await request(ctx.app).patch(`/api/designers/tasks/${assignmentId}/start`).set(ctx.headers.designerHeader())).status).toBe(200);
            expect((await request(ctx.app).patch(`/api/designers/tasks/${assignmentId}/start`).set(ctx.headers.designerHeader())).status).toBe(400);

            const finishRes = await request(ctx.app)
                .patch(`/api/designers/tasks/${assignmentId}/finish`)
                .set(ctx.headers.designerHeader())
                .send({ catatan: 'Siap cetak', file_hasil_desain: '/uploads/desain.pdf' });
            expect(finishRes.status).toBe(200);

            // Delete assignment & deactivate designer
            const assign2 = await request(ctx.app)
                .post('/api/designers/assign')
                .set(ctx.headers.operatorHeader())
                .send({ task_id: 'dpt-m1c-2', designer_id: designerId });
            expect(assign2.status).toBe(201);
            expect((await request(ctx.app).delete(`/api/designers/assignments/${assign2.body.id}`).set(ctx.headers.operatorHeader())).status).toBe(200);
            expect((await request(ctx.app).delete(`/api/designers/assignments/${assign2.body.id}`).set(ctx.headers.operatorHeader())).status).toBe(404);

            // Regression: SPK transitioning to 'Proses Cetak' / 'Finishing' frees designer consistently across GET /, GET /my-tasks, and POST /assign
            const spkForPrint = await request(ctx.app)
                .post('/api/spk')
                .set(ctx.headers.operatorHeader())
                .send({
                    customer_name: 'Test Konsistensi Desainer',
                    product_name: 'Kalender Dinding',
                    product_qty: 200
                });
            expect(spkForPrint.status).toBe(201);
            const spkAssignId = spkForPrint.body.id;

            const assignSpk = await request(ctx.app)
                .post('/api/designers/assign')
                .set(ctx.headers.operatorHeader())
                .send({ task_id: spkAssignId, designer_id: designerId });
            expect(assignSpk.status).toBe(201);

            const moveToPrint = await request(ctx.app)
                .patch(`/api/spk/${spkAssignId}/status`)
                .set(ctx.headers.operatorHeader())
                .send({ status: 'Proses Cetak' });
            expect(moveToPrint.status).toBe(200);

            const listAfterPrint = await request(ctx.app).get('/api/designers').set(ctx.headers.operatorHeader());
            expect(listAfterPrint.status).toBe(200);
            const desAfterPrint = listAfterPrint.body.find((d) => d.id === designerId);
            expect(desAfterPrint.status_kerja).toBe('kosong');

            const myTasksOther = await request(ctx.app).get('/api/designers/my-tasks').set(otherDesHeader);
            expect(myTasksOther.status).toBe(200);
            expect(myTasksOther.body.some((t) => t.task_id === spkAssignId)).toBe(false);

            const reassignAfterPrint = await request(ctx.app)
                .post('/api/designers/assign')
                .set(ctx.headers.operatorHeader())
                .send({ task_id: 'dpt-m1c-2', designer_id: designerId });
            expect(reassignAfterPrint.status).toBe(201);
            expect((await request(ctx.app).delete(`/api/designers/assignments/${reassignAfterPrint.body.id}`).set(ctx.headers.operatorHeader())).status).toBe(200);

            expect((await request(ctx.app).delete(`/api/designers/${designerId}`).set(ctx.headers.adminHeader())).status).toBe(200);
            expect((await request(ctx.app).delete('/api/designers/no-des').set(ctx.headers.adminHeader())).status).toBe(404);
        });
    });

    // ─── Suite 5: Design Logs (Timer & Cost Aggregation) ─────────────────────────
    describe('5. Design Logs (Timer & Cost Aggregation)', () => {
        let logId1;
        let logId2;

        it('enforces auth/RBAC, starts timer, prevents negative UTC+7 duration on stop, and updates order_items.design_cost', async () => {
            expect((await request(ctx.app).post('/api/design-logs/start').send({ order_item_id: 'oi-m1c-1' })).status).toBe(401);
            expect((await request(ctx.app).post('/api/design-logs/start').set(ctx.headers.kasirHeader()).send({ order_item_id: 'oi-m1c-1' })).status).toBe(403);

            expect((await request(ctx.app).post('/api/design-logs/start').set(ctx.headers.designerHeader()).send({})).status).toBe(400);
            expect((await request(ctx.app).post('/api/design-logs/start').set(ctx.headers.designerHeader()).send({ order_item_id: 'missing-oi' })).status).toBe(404);

            const startRes = await request(ctx.app)
                .post('/api/design-logs/start')
                .set(ctx.headers.designerHeader())
                .send({ order_item_id: 'oi-m1c-1', catatan: 'Mulai layout' });
            expect(startRes.status).toBe(201);
            expect(startRes.body.tarif_per_jam).toBe(50000);
            logId1 = startRes.body.id;

            // Active timer conflict -> 409
            expect((await request(ctx.app).post('/api/design-logs/start').set(ctx.headers.designerHeader()).send({ order_item_id: 'oi-m1c-1' })).status).toBe(409);

            const activeRes = await request(ctx.app).get('/api/design-logs/active').set(ctx.headers.designerHeader());
            expect(activeRes.status).toBe(200);
            expect(activeRes.body.id).toBe(logId1);
            expect(activeRes.body.nama_item).toBe('Backdrop 3x2');

            // Backdate start_time by 30 minutes in UTC SQL format to test real positive duration & cost
            const thirtyMinsAgoUtc = new Date(Date.now() - 30 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' ');
            await ctx.db.query('UPDATE design_logs SET start_time = ? WHERE id = ?', [thirtyMinsAgoUtc, logId1]);

            const stopRes = await request(ctx.app)
                .patch(`/api/design-logs/${logId1}/stop`)
                .set(ctx.headers.designerHeader())
                .send({ catatan: 'Selesai desain' });
            expect(stopRes.status).toBe(200);
            expect(stopRes.body.log.total_durasi_menit).toBeGreaterThanOrEqual(29);
            expect(stopRes.body.log.total_biaya_desain).toBeGreaterThan(0);

            const [oiRows] = await ctx.db.query('SELECT design_cost FROM order_items WHERE id = ?', ['oi-m1c-1']);
            expect(oiRows[0].design_cost).toBe(stopRes.body.log.total_biaya_desain);

            // Already stopped -> 400; missing -> 404
            expect((await request(ctx.app).patch(`/api/design-logs/${logId1}/stop`).set(ctx.headers.designerHeader()).send({})).status).toBe(400);
            expect((await request(ctx.app).patch('/api/design-logs/999999/stop').set(ctx.headers.designerHeader()).send({})).status).toBe(404);

            // Start second log and test pause -> stop lifecycle cleanly without 400 or lost duration/cost
            const log1Cost = stopRes.body.log.total_biaya_desain;
            const start2 = await request(ctx.app)
                .post('/api/design-logs/start')
                .set(ctx.headers.designerHeader())
                .send({ order_item_id: 'oi-m1c-1' });
            expect(start2.status).toBe(201);
            logId2 = start2.body.id;

            const fifteenMinsAgoUtc = new Date(Date.now() - 15 * 60 * 1000).toISOString().slice(0, 19).replace('T', ' ');
            await ctx.db.query('UPDATE design_logs SET start_time = ? WHERE id = ?', [fifteenMinsAgoUtc, logId2]);

            expect((await request(ctx.app).patch(`/api/design-logs/${logId2}/pause`).set(ctx.headers.designerHeader())).status).toBe(200);
            expect((await request(ctx.app).patch(`/api/design-logs/${logId2}/pause`).set(ctx.headers.designerHeader())).status).toBe(400);
            expect((await request(ctx.app).patch('/api/design-logs/999999/pause').set(ctx.headers.designerHeader())).status).toBe(404);

            const stop2Res = await request(ctx.app)
                .patch(`/api/design-logs/${logId2}/stop`)
                .set(ctx.headers.designerHeader())
                .send({ catatan: 'Stop setelah jeda' });
            expect(stop2Res.status).toBe(200);
            expect(stop2Res.body.log.total_durasi_menit).toBeGreaterThanOrEqual(14);
            expect(stop2Res.body.log.total_biaya_desain).toBeGreaterThan(0);

            // Stopping an already-finalized paused session must still return 400
            expect((await request(ctx.app).patch(`/api/design-logs/${logId2}/stop`).set(ctx.headers.designerHeader()).send({})).status).toBe(400);

            const [oiAfterPauseStop] = await ctx.db.query('SELECT design_cost FROM order_items WHERE id = ?', ['oi-m1c-1']);
            expect(oiAfterPauseStop[0].design_cost).toBe(log1Cost + stop2Res.body.log.total_biaya_desain);

            // Start third log and test pause -> resume -> stop lifecycle
            const start3 = await request(ctx.app)
                .post('/api/design-logs/start')
                .set(ctx.headers.designerHeader())
                .send({ order_item_id: 'oi-m1c-1' });
            expect(start3.status).toBe(201);
            const logId3 = start3.body.id;
            expect((await request(ctx.app).patch(`/api/design-logs/${logId3}/pause`).set(ctx.headers.designerHeader())).status).toBe(200);
            expect((await request(ctx.app).patch(`/api/design-logs/${logId3}/resume`).set(ctx.headers.designerHeader())).status).toBe(200);
            const stop3Res = await request(ctx.app)
                .patch(`/api/design-logs/${logId3}/stop`)
                .set(ctx.headers.designerHeader())
                .send({});
            expect(stop3Res.status).toBe(200);
            expect(stop3Res.body.log.total_durasi_menit).not.toBeNull();
            expect(stop3Res.body.log.total_biaya_desain).not.toBeNull();

            const itemLogs = await request(ctx.app).get('/api/design-logs/item/oi-m1c-1').set(ctx.headers.designerHeader());
            expect(itemLogs.status).toBe(200);
            expect(itemLogs.body).toHaveLength(3);
        });
    });

    // ─── Suite 6: Handovers CRUD & Persistence ────────────────────────────────────
    describe('6. Handovers CRUD & Persistence', () => {
        let handoverId;

        it('enforces RBAC and performs full Handovers CRUD without Invalid Date crashes', async () => {
            expect((await request(ctx.app).get('/api/handovers')).status).toBe(401);
            expect((await request(ctx.app).post('/api/handovers').set(ctx.headers.teknisiHeader()).send({ transactionId: 'trx-m1c-1', receiverName: 'Budi' })).status).toBe(403);
            expect((await request(ctx.app).post('/api/handovers').set(ctx.headers.designerHeader()).send({ transactionId: 'trx-m1c-1', receiverName: 'Budi' })).status).toBe(403);

            // Validation & missing trx
            expect((await request(ctx.app).post('/api/handovers').set(ctx.headers.kasirHeader()).send({ transactionId: 'trx-m1c-1' })).status).toBe(400);
            expect((await request(ctx.app).post('/api/handovers').set(ctx.headers.kasirHeader()).send({ transactionId: 'missing-trx', receiverName: 'Budi' })).status).toBe(404);

            // Create without handoverDate -> safe current datetime!
            const createRes = await request(ctx.app)
                .post('/api/handovers')
                .set(ctx.headers.kasirHeader())
                .send({
                    transactionId: 'trx-m1c-1',
                    receiverName: 'Budi Penerima',
                    receiverPhone: '08123456',
                    notes: 'Diterima lengkap'
                });
            expect(createRes.status).toBe(201);
            expect(createRes.body.id).toBeTruthy();
            expect(createRes.body.handoverDate).toMatch(/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/);
            handoverId = createRes.body.id;

            // Duplicate transaction handover -> 409
            expect((await request(ctx.app).post('/api/handovers').set(ctx.headers.kasirHeader()).send({ transactionId: 'trx-m1c-1', receiverName: 'Budi' })).status).toBe(409);

            const listRes = await request(ctx.app).get('/api/handovers').set(ctx.headers.kasirHeader());
            expect(listRes.status).toBe(200);
            expect(listRes.body.some((h) => h.id === handoverId && h.receiverName === 'Budi Penerima')).toBe(true);

            const detailRes = await request(ctx.app).get(`/api/handovers/${handoverId}`).set(ctx.headers.kasirHeader());
            expect(detailRes.status).toBe(200);
            expect(detailRes.body.invoiceNo).toBe('INV-M1C-001');
            expect((await request(ctx.app).get('/api/handovers/999999').set(ctx.headers.kasirHeader())).status).toBe(404);

            // Update
            expect((await request(ctx.app).put(`/api/handovers/${handoverId}`).set(ctx.headers.operatorHeader()).send({ receiverName: 'Budi Update', notes: 'OK' })).status).toBe(200);
            expect((await request(ctx.app).put('/api/handovers/999999').set(ctx.headers.operatorHeader()).send({ receiverName: 'X' })).status).toBe(404);

            // Delete RBAC: kasir denied (403), admin allowed (200)
            expect((await request(ctx.app).delete(`/api/handovers/${handoverId}`).set(ctx.headers.kasirHeader())).status).toBe(403);
            expect((await request(ctx.app).delete(`/api/handovers/${handoverId}`).set(ctx.headers.adminHeader())).status).toBe(200);
            expect((await request(ctx.app).delete(`/api/handovers/${handoverId}`).set(ctx.headers.adminHeader())).status).toBe(404);
        });
    });

    // ─── Suite 7: Transactions Payment RBAC & Validation ──────────────────────────
    describe('7. Transactions Payment RBAC & Validation (PUT /api/transactions/:id/pay)', () => {
        it('enforces auth, RBAC, positive amount validation, 404/409 checks, and updates paid/status/cash_flow', async () => {
            expect((await request(ctx.app).put('/api/transactions/trx-m1c-1/pay').send({ paidAmount: 50000 })).status).toBe(401);
            expect((await request(ctx.app).put('/api/transactions/trx-m1c-1/pay').set(ctx.headers.operatorHeader()).send({ paidAmount: 50000 })).status).toBe(403);
            expect((await request(ctx.app).put('/api/transactions/trx-m1c-1/pay').set(ctx.headers.teknisiHeader()).send({ paidAmount: 50000 })).status).toBe(403);
            expect((await request(ctx.app).put('/api/transactions/trx-m1c-1/pay').set(ctx.headers.designerHeader()).send({ paidAmount: 50000 })).status).toBe(403);

            // Invalid payloads -> 400 (including boolean, array, object, whitespace, null coercion attempts)
            expect((await request(ctx.app).put('/api/transactions/trx-m1c-1/pay').set(ctx.headers.kasirHeader()).send({ paidAmount: 0 })).status).toBe(400);
            expect((await request(ctx.app).put('/api/transactions/trx-m1c-1/pay').set(ctx.headers.kasirHeader()).send({ paidAmount: -5000 })).status).toBe(400);
            expect((await request(ctx.app).put('/api/transactions/trx-m1c-1/pay').set(ctx.headers.kasirHeader()).send({ paidAmount: 'abc' })).status).toBe(400);
            expect((await request(ctx.app).put('/api/transactions/trx-m1c-1/pay').set(ctx.headers.kasirHeader()).send({ paidAmount: true })).status).toBe(400);
            expect((await request(ctx.app).put('/api/transactions/trx-m1c-1/pay').set(ctx.headers.kasirHeader()).send({ paidAmount: false })).status).toBe(400);
            expect((await request(ctx.app).put('/api/transactions/trx-m1c-1/pay').set(ctx.headers.kasirHeader()).send({ paidAmount: [] })).status).toBe(400);
            expect((await request(ctx.app).put('/api/transactions/trx-m1c-1/pay').set(ctx.headers.kasirHeader()).send({ paidAmount: [5000] })).status).toBe(400);
            expect((await request(ctx.app).put('/api/transactions/trx-m1c-1/pay').set(ctx.headers.kasirHeader()).send({ paidAmount: {} })).status).toBe(400);
            expect((await request(ctx.app).put('/api/transactions/trx-m1c-1/pay').set(ctx.headers.kasirHeader()).send({ paidAmount: '   ' })).status).toBe(400);
            expect((await request(ctx.app).put('/api/transactions/trx-m1c-1/pay').set(ctx.headers.kasirHeader()).send({ paidAmount: null })).status).toBe(400);
            expect((await request(ctx.app).put('/api/transactions/trx-m1c-1/pay').set(ctx.headers.kasirHeader()).send({})).status).toBe(400);

            // Void / batal transactions -> 409
            await ctx.db.query(
                `INSERT INTO transactions (id, invoice_no, date, customer_name, user_id, user_name, type, subtotal, discount, total, paid, change_amount, payment_type, status)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                ['trx-m1c-void', 'INV-M1C-VOID', '2026-12-06 12:00:00', 'Budi', 'u2', 'Kasir Depan', 'pos', 50000, 0, 50000, 0, 0, 'tunai', 'void']
            );
            await ctx.db.query(
                `INSERT INTO transactions (id, invoice_no, date, customer_name, user_id, user_name, type, subtotal, discount, total, paid, change_amount, payment_type, status)
                 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                ['trx-m1c-batal', 'INV-M1C-BATAL', '2026-12-06 12:05:00', 'Budi', 'u2', 'Kasir Depan', 'pos', 50000, 0, 50000, 0, 0, 'tunai', 'batal']
            );
            const voidPay = await request(ctx.app).put('/api/transactions/trx-m1c-void/pay').set(ctx.headers.kasirHeader()).send({ paidAmount: 10000 });
            expect(voidPay.status).toBe(409);
            const batalPay = await request(ctx.app).put('/api/transactions/trx-m1c-batal/pay').set(ctx.headers.kasirHeader()).send({ paidAmount: 10000 });
            expect(batalPay.status).toBe(409);

            // Missing transaction -> 404 (not 500)
            expect((await request(ctx.app).put('/api/transactions/missing-trx/pay').set(ctx.headers.kasirHeader()).send({ paidAmount: 10000 })).status).toBe(404);

            // Already paid -> 409
            expect((await request(ctx.app).put('/api/transactions/trx-m1c-2/pay').set(ctx.headers.kasirHeader()).send({ paidAmount: 10000 })).status).toBe(409);

            // Partial payment (40000 of 100000 -> debt)
            const partialPay = await request(ctx.app)
                .put('/api/transactions/trx-m1c-1/pay')
                .set(ctx.headers.kasirHeader())
                .send({ paidAmount: '40000', paymentMethod: 'QRIS' });
            expect(partialPay.status).toBe(200);
            expect(partialPay.body.paid).toBe(40000);
            expect(partialPay.body.status).toBe('debt');

            // Final settlement via snake_case aliases (60000 -> paid)
            const finalPay = await request(ctx.app)
                .put('/api/transactions/trx-m1c-1/pay')
                .set(ctx.headers.kasirHeader())
                .send({ paid_amount: 60000, payment_method: 'Transfer' });
            expect(finalPay.status).toBe(200);
            expect(finalPay.body.paid).toBe(100000);
            expect(finalPay.body.status).toBe('paid');

            const [cfRows] = await ctx.db.query("SELECT id, amount FROM cash_flow WHERE reference_id = 'trx-m1c-1'");
            expect(cfRows).toHaveLength(2);
            expect(cfRows.reduce((s, r) => s + Number(r.amount), 0)).toBe(100000);
        });
    });
});
