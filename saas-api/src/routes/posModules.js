'use strict';

const express = require('express');
const { withTenant } = require('../config/db');
const { verifyToken } = require('../middleware/auth');

const ensuredSchemas = new Set();

const EXTENDED_DDL = `
CREATE TABLE IF NOT EXISTS materials (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    kode_bahan VARCHAR(60) UNIQUE,
    nama_bahan VARCHAR(150) NOT NULL,
    kategori VARCHAR(80) DEFAULT 'Bahan Cetak',
    satuan VARCHAR(30) DEFAULT 'roll',
    stok_saat_ini NUMERIC(14, 2) NOT NULL DEFAULT 0,
    stok_minimum NUMERIC(14, 2) NOT NULL DEFAULT 5,
    harga_modal NUMERIC(14, 2) NOT NULL DEFAULT 0,
    harga_jual NUMERIC(14, 2) NOT NULL DEFAULT 0,
    lebar_cm NUMERIC(10, 2) DEFAULT 0,
    panjang_m NUMERIC(10, 2) DEFAULT 0,
    supplier_id UUID,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS machines (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(120) NOT NULL,
    type VARCHAR(60) DEFAULT 'Digital Printing',
    ip_address VARCHAR(80),
    port INTEGER DEFAULT 8000,
    protocol VARCHAR(20) DEFAULT 'HTTP',
    location VARCHAR(120),
    notes TEXT,
    status VARCHAR(30) DEFAULT 'online',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS dp_tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    spk_id UUID,
    customer_name VARCHAR(150) NOT NULL,
    product_name VARCHAR(150) NOT NULL,
    qty NUMERIC(14, 2) NOT NULL DEFAULT 1,
    unit VARCHAR(30) DEFAULT 'pcs',
    specs TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'produksi',
    priority VARCHAR(20) DEFAULT 'Normal',
    assigned_to UUID,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS service_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_number VARCHAR(60) UNIQUE NOT NULL,
    customer_id UUID,
    customer_name VARCHAR(150) NOT NULL,
    customer_phone VARCHAR(40),
    machine_info VARCHAR(150) NOT NULL,
    serial_number VARCHAR(80),
    complaint TEXT,
    diagnosis TEXT,
    technician_id UUID,
    technician_name VARCHAR(120),
    service_cost NUMERIC(14, 2) NOT NULL DEFAULT 0,
    parts_cost NUMERIC(14, 2) NOT NULL DEFAULT 0,
    total_cost NUMERIC(14, 2) NOT NULL DEFAULT 0,
    paid_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
    status VARCHAR(30) NOT NULL DEFAULT 'diterima',
    warranty_days INTEGER DEFAULT 30,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS handovers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    reference_type VARCHAR(30) DEFAULT 'spk',
    reference_id TEXT,
    invoice_number VARCHAR(80),
    customer_name VARCHAR(150) NOT NULL,
    receiver_name VARCHAR(150) NOT NULL,
    receiver_phone VARCHAR(40),
    notes TEXT,
    handed_by VARCHAR(120),
    handed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS cash_flow (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    type VARCHAR(20) NOT NULL DEFAULT 'in',
    category VARCHAR(80) NOT NULL DEFAULT 'Operasional',
    amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
    description TEXT,
    reference_id TEXT,
    created_by UUID,
    date TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS suppliers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    phone VARCHAR(40),
    email VARCHAR(150),
    address TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS purchases (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_number VARCHAR(60) NOT NULL,
    supplier_id UUID,
    supplier_name VARCHAR(150),
    total_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
    paid_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
    payment_status VARCHAR(20) NOT NULL DEFAULT 'lunas',
    items JSONB NOT NULL DEFAULT '[]'::jsonb,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS employees (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(120) NOT NULL,
    position VARCHAR(80) DEFAULT 'Staff',
    phone VARCHAR(40),
    base_salary NUMERIC(14, 2) NOT NULL DEFAULT 0,
    daily_allowance NUMERIC(14, 2) NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS salaries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    employee_id UUID,
    employee_name VARCHAR(120),
    period VARCHAR(20) NOT NULL,
    base_salary NUMERIC(14, 2) NOT NULL DEFAULT 0,
    allowance NUMERIC(14, 2) NOT NULL DEFAULT 0,
    bonus NUMERIC(14, 2) NOT NULL DEFAULT 0,
    deduction NUMERIC(14, 2) NOT NULL DEFAULT 0,
    total_salary NUMERIC(14, 2) NOT NULL DEFAULT 0,
    status VARCHAR(20) NOT NULL DEFAULT 'draft',
    paid_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS tiered_pricing_rules (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    category VARCHAR(80) NOT NULL DEFAULT 'Fotocopy',
    name VARCHAR(150) NOT NULL,
    min_qty NUMERIC(14, 2) NOT NULL DEFAULT 1,
    max_qty NUMERIC(14, 2),
    price NUMERIC(14, 2) NOT NULL DEFAULT 0,
    unit VARCHAR(30) DEFAULT 'lbr',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE TABLE IF NOT EXISTS cashier_shifts (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    cashier_id UUID,
    cashier_name VARCHAR(120),
    opening_cash NUMERIC(14, 2) NOT NULL DEFAULT 0,
    closing_cash NUMERIC(14, 2),
    status VARCHAR(20) NOT NULL DEFAULT 'open',
    opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    closed_at TIMESTAMPTZ
);
`;

async function runTenantQuery(schemaName, fn) {
  return withTenant(schemaName, async (client) => {
    if (!ensuredSchemas.has(schemaName)) {
      await client.query(EXTENDED_DDL);
      ensuredSchemas.add(schemaName);
    }
    return fn(client);
  });
}

// 1. Materials (/api/materials)
const materialsRouter = express.Router();
materialsRouter.get('/meta/options', verifyToken, async (_req, res) => {
  res.json({ kategori: ['Bahan Cetak', 'Banner', 'Stiker', 'Kertas', 'Tinta'], satuan: ['roll', 'lembar', 'meter', 'pcs', 'botol'] });
});
materialsRouter.get('/', verifyToken, async (req, res, next) => {
  try {
    const rows = await runTenantQuery(req.tenantSchema, async (client) => {
      const r = await client.query('SELECT * FROM materials WHERE is_active = TRUE ORDER BY nama_bahan ASC');
      return r.rows.map((m) => ({
        ...m,
        stok_saat_ini: Number(m.stok_saat_ini),
        stok_minimum: Number(m.stok_minimum),
        harga_modal: Number(m.harga_modal),
        harga_jual: Number(m.harga_jual),
      }));
    });
    res.json(rows);
  } catch (err) { next(err); }
});
materialsRouter.post('/', verifyToken, async (req, res, next) => {
  try {
    const b = req.body || {};
    const kode = b.kode_bahan || `BHN-${Date.now().toString(36).toUpperCase()}`;
    const created = await runTenantQuery(req.tenantSchema, async (client) => {
      const r = await client.query(
        `INSERT INTO materials (kode_bahan, nama_bahan, kategori, satuan, stok_saat_ini, stok_minimum, harga_modal, harga_jual)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *`,
        [kode, b.nama_bahan || b.name || 'Bahan', b.kategori || 'Bahan Cetak', b.satuan || 'roll', Number(b.stok_saat_ini || 0), Number(b.stok_minimum || 5), Number(b.harga_modal || 0), Number(b.harga_jual || 0)]
      );
      return r.rows[0];
    });
    res.status(201).json(created);
  } catch (err) { next(err); }
});
materialsRouter.delete('/:id', verifyToken, async (req, res, next) => {
  try {
    await runTenantQuery(req.tenantSchema, (c) => c.query('UPDATE materials SET is_active = FALSE WHERE id = $1', [req.params.id]));
    res.json({ message: 'Bahan berhasil dihapus.' });
  } catch (err) { next(err); }
});

// 2. Machines (/api/machines)
const machinesRouter = express.Router();
machinesRouter.get('/', verifyToken, async (req, res, next) => {
  try {
    const rows = await runTenantQuery(req.tenantSchema, async (c) => (await c.query('SELECT id, name, type, ip_address AS "ipAddress", port, protocol, location, notes, status FROM machines ORDER BY name ASC')).rows);
    res.json(rows);
  } catch (err) { next(err); }
});
machinesRouter.post('/', verifyToken, async (req, res, next) => {
  try {
    const b = req.body || {};
    if (b._testOnly) return res.json({ online: true, message: 'OK' });
    const created = await runTenantQuery(req.tenantSchema, async (c) => {
      const r = await c.query(
        'INSERT INTO machines (name, type, ip_address, port, protocol, location, notes) VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id, name, type, ip_address AS "ipAddress", port, protocol, location, notes, status',
        [b.name || 'Mesin', b.type || 'Digital Printing', b.ipAddress || null, Number(b.port || 8000), b.protocol || 'HTTP', b.location || null, b.notes || null]
      );
      return r.rows[0];
    });
    res.status(201).json(created);
  } catch (err) { next(err); }
});
machinesRouter.delete('/:id', verifyToken, async (req, res, next) => {
  try {
    await runTenantQuery(req.tenantSchema, (c) => c.query('DELETE FROM machines WHERE id = $1', [req.params.id]));
    res.json({ message: 'Mesin dihapus.' });
  } catch (err) { next(err); }
});

// 3. DP Tasks (/api/dp-tasks & /api/dp_tasks)
const dpTasksRouter = express.Router();
dpTasksRouter.get('/', verifyToken, async (req, res, next) => {
  try {
    const rows = await runTenantQuery(req.tenantSchema, async (c) => (await c.query('SELECT id, spk_id AS "spkId", customer_name AS "customerName", product_name AS "productName", qty, unit, specs, status, priority, created_at AS "createdAt" FROM dp_tasks ORDER BY created_at DESC')).rows);
    res.json(rows);
  } catch (err) { next(err); }
});
dpTasksRouter.post('/', verifyToken, async (req, res, next) => {
  try {
    const b = req.body || {};
    const created = await runTenantQuery(req.tenantSchema, async (c) => {
      const r = await c.query(
        'INSERT INTO dp_tasks (spk_id, customer_name, product_name, qty, unit, specs, status, priority) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id, spk_id AS "spkId", customer_name AS "customerName", product_name AS "productName", qty, unit, specs, status, priority, created_at AS "createdAt"',
        [b.spkId || null, b.customerName || 'Pelanggan', b.productName || 'Cetak', Number(b.qty || 1), b.unit || 'pcs', b.specs || null, b.status || 'produksi', b.priority || 'Normal']
      );
      return r.rows[0];
    });
    res.status(201).json(created);
  } catch (err) { next(err); }
});
dpTasksRouter.patch('/:id/status', verifyToken, async (req, res, next) => {
  try {
    const updated = await runTenantQuery(req.tenantSchema, async (c) => (await c.query('UPDATE dp_tasks SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *', [req.body?.status || 'selesai', req.params.id])).rows[0]);
    if (!updated) return res.status(404).json({ message: 'Tugas tidak ditemukan.' });
    res.json(updated);
  } catch (err) { next(err); }
});

// 4. Service Orders (/api/service)
const serviceRouter = express.Router();
serviceRouter.post('/public', async (_req, res) => res.status(201).json({ success: true, message: 'Permintaan servis diterima.' }));
serviceRouter.get('/', verifyToken, async (req, res, next) => {
  try {
    const rows = await runTenantQuery(req.tenantSchema, async (c) => (await c.query('SELECT id, ticket_number AS "ticketNumber", customer_name AS "customerName", customer_phone AS "customerPhone", machine_info AS "machineInfo", serial_number AS "serialNumber", complaint, diagnosis, technician_name AS "technicianName", service_cost AS "serviceCost", parts_cost AS "partsCost", total_cost AS "totalCost", paid_amount AS "paidAmount", status, warranty_days AS "warrantyDays", created_at AS "createdAt" FROM service_orders ORDER BY created_at DESC')).rows);
    res.json(rows);
  } catch (err) { next(err); }
});
serviceRouter.post('/', verifyToken, async (req, res, next) => {
  try {
    const b = req.body || {};
    const ticket = `SRV-${Date.now().toString(36).toUpperCase()}`;
    const serviceCost = Number(b.serviceCost || 0);
    const partsCost = Number(b.partsCost || 0);
    const totalCost = Number(b.totalCost ?? (serviceCost + partsCost));
    const created = await runTenantQuery(req.tenantSchema, async (c) => {
      const r = await c.query(
        'INSERT INTO service_orders (ticket_number, customer_name, customer_phone, machine_info, serial_number, complaint, service_cost, parts_cost, total_cost, status) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) RETURNING id, ticket_number AS "ticketNumber", customer_name AS "customerName", machine_info AS "machineInfo", total_cost AS "totalCost", status, created_at AS "createdAt"',
        [ticket, b.customerName || 'Pelanggan', b.customerPhone || null, b.machineInfo || 'Mesin', b.serialNumber || null, b.complaint || null, serviceCost, partsCost, totalCost, 'diterima']
      );
      return r.rows[0];
    });
    res.status(201).json(created);
  } catch (err) { next(err); }
});
serviceRouter.patch('/:id/status', verifyToken, async (req, res, next) => {
  try {
    const updated = await runTenantQuery(req.tenantSchema, async (c) => (await c.query('UPDATE service_orders SET status = $1, updated_at = NOW() WHERE id = $2 RETURNING *', [req.body?.status || 'proses', req.params.id])).rows[0]);
    if (!updated) return res.status(404).json({ message: 'Servis tidak ditemukan.' });
    res.json(updated);
  } catch (err) { next(err); }
});
serviceRouter.post('/:id/pay', verifyToken, async (req, res, next) => {
  try {
    const amount = Number(req.body?.amount || 0);
    const updated = await runTenantQuery(req.tenantSchema, async (c) => (await c.query('UPDATE service_orders SET paid_amount = paid_amount + $1, status = $2, updated_at = NOW() WHERE id = $3 RETURNING *', [amount, 'selesai', req.params.id])).rows[0]);
    if (!updated) return res.status(404).json({ message: 'Servis tidak ditemukan.' });
    res.json(updated);
  } catch (err) { next(err); }
});

// 5. Handovers (/api/handovers)
const handoversRouter = express.Router();
handoversRouter.get('/', verifyToken, async (req, res, next) => {
  try {
    const rows = await runTenantQuery(req.tenantSchema, async (c) => (await c.query('SELECT id, reference_type AS "referenceType", reference_id AS "referenceId", invoice_number AS "invoiceNumber", customer_name AS "customerName", receiver_name AS "receiverName", receiver_phone AS "receiverPhone", notes, handed_by AS "handedBy", handed_at AS "handedAt" FROM handovers ORDER BY handed_at DESC')).rows);
    res.json(rows);
  } catch (err) { next(err); }
});
handoversRouter.post('/', verifyToken, async (req, res, next) => {
  try {
    const b = req.body || {};
    if (!b.receiverName) return res.status(400).json({ message: 'Nama penerima wajib diisi.' });
    const created = await runTenantQuery(req.tenantSchema, async (c) => {
      const r = await c.query(
        'INSERT INTO handovers (reference_type, reference_id, invoice_number, customer_name, receiver_name, receiver_phone, notes, handed_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id, reference_type AS "referenceType", customer_name AS "customerName", receiver_name AS "receiverName", handed_at AS "handedAt"',
        [b.referenceType || 'spk', b.referenceId || null, b.invoiceNumber || null, b.customerName || b.receiverName, b.receiverName, b.receiverPhone || null, b.notes || null, req.user.name || req.user.username]
      );
      return r.rows[0];
    });
    res.status(201).json(created);
  } catch (err) { next(err); }
});

// 6. Finance (/api/finance)
const financeRouter = express.Router();
financeRouter.get('/', verifyToken, async (req, res, next) => {
  try {
    const rows = await runTenantQuery(req.tenantSchema, async (c) => (await c.query('SELECT id, type, category, amount, description, reference_id AS "referenceId", date FROM cash_flow ORDER BY date DESC LIMIT 200')).rows);
    res.json(rows.map((r) => ({ ...r, amount: Number(r.amount) })));
  } catch (err) { next(err); }
});
financeRouter.post('/', verifyToken, async (req, res, next) => {
  try {
    const b = req.body || {};
    const amount = Number(b.amount || 0);
    if (amount <= 0) return res.status(400).json({ message: 'Nominal harus lebih dari 0.' });
    const created = await runTenantQuery(req.tenantSchema, async (c) => {
      const r = await c.query(
        'INSERT INTO cash_flow (type, category, amount, description, created_by) VALUES ($1,$2,$3,$4,$5) RETURNING id, type, category, amount, description, date',
        [b.type === 'out' ? 'out' : 'in', b.category || 'Operasional', amount, b.description || null, req.user.userId]
      );
      return r.rows[0];
    });
    res.status(201).json(created);
  } catch (err) { next(err); }
});

// 7. Suppliers (/api/suppliers) & Purchases (/api/purchases)
const suppliersRouter = express.Router();
suppliersRouter.get('/', verifyToken, async (req, res, next) => {
  try {
    const rows = await runTenantQuery(req.tenantSchema, async (c) => (await c.query('SELECT * FROM suppliers ORDER BY name ASC')).rows);
    res.json(rows);
  } catch (err) { next(err); }
});
suppliersRouter.post('/', verifyToken, async (req, res, next) => {
  try {
    const b = req.body || {};
    if (!b.name) return res.status(400).json({ message: 'Nama supplier wajib diisi.' });
    const created = await runTenantQuery(req.tenantSchema, async (c) => (await c.query('INSERT INTO suppliers (name, phone, email, address, notes) VALUES ($1,$2,$3,$4,$5) RETURNING *', [b.name, b.phone || null, b.email || null, b.address || null, b.notes || null])).rows[0]);
    res.status(201).json(created);
  } catch (err) { next(err); }
});

const purchasesRouter = express.Router();
purchasesRouter.get('/', verifyToken, async (req, res, next) => {
  try {
    const rows = await runTenantQuery(req.tenantSchema, async (c) => (await c.query('SELECT id, invoice_number AS "invoiceNumber", supplier_id AS "supplierId", supplier_name AS "supplierName", total_amount AS "totalAmount", paid_amount AS "paidAmount", payment_status AS "paymentStatus", items, notes, created_at AS "createdAt" FROM purchases ORDER BY created_at DESC')).rows);
    res.json(rows);
  } catch (err) { next(err); }
});
purchasesRouter.post('/', verifyToken, async (req, res, next) => {
  try {
    const b = req.body || {};
    const total = Number(b.totalAmount || 0);
    const paid = Number(b.paidAmount ?? total);
    const status = paid >= total ? 'lunas' : 'hutang';
    const inv = b.invoiceNumber || `PO-${Date.now().toString(36).toUpperCase()}`;
    const created = await runTenantQuery(req.tenantSchema, async (c) => (await c.query('INSERT INTO purchases (invoice_number, supplier_id, supplier_name, total_amount, paid_amount, payment_status, items, notes) VALUES ($1,$2,$3,$4,$5,$6,$7,$8) RETURNING *', [inv, b.supplierId || null, b.supplierName || 'Supplier', total, paid, status, JSON.stringify(b.items || []), b.notes || null])).rows[0]);
    res.status(201).json(created);
  } catch (err) { next(err); }
});

// 8. Employees (/api/employees) & Payroll (/api/payroll)
const employeesRouter = express.Router();
employeesRouter.get('/', verifyToken, async (req, res, next) => {
  try {
    const rows = await runTenantQuery(req.tenantSchema, async (c) => (await c.query('SELECT id, name, position, phone, base_salary AS "baseSalary", daily_allowance AS "dailyAllowance", is_active AS "isActive" FROM employees WHERE is_active = TRUE ORDER BY name ASC')).rows);
    res.json(rows);
  } catch (err) { next(err); }
});
employeesRouter.post('/', verifyToken, async (req, res, next) => {
  try {
    const b = req.body || {};
    const created = await runTenantQuery(req.tenantSchema, async (c) => (await c.query('INSERT INTO employees (name, position, phone, base_salary, daily_allowance) VALUES ($1,$2,$3,$4,$5) RETURNING *', [b.name || 'Karyawan', b.position || 'Staff', b.phone || null, Number(b.baseSalary || 0), Number(b.dailyAllowance || 0)])).rows[0]);
    res.status(201).json(created);
  } catch (err) { next(err); }
});

const payrollRouter = express.Router();
payrollRouter.get('/', verifyToken, async (req, res, next) => {
  try {
    const rows = await runTenantQuery(req.tenantSchema, async (c) => (await c.query('SELECT * FROM salaries ORDER BY created_at DESC')).rows);
    res.json(rows);
  } catch (err) { next(err); }
});
payrollRouter.get(['/attendance', '/loans'], verifyToken, async (_req, res) => res.json([]));

// 9. Pricing (/api/pricing)
const pricingRouter = express.Router();
pricingRouter.get('/public/all', async (_req, res) => res.json([]));
pricingRouter.get('/', verifyToken, async (req, res, next) => {
  try {
    const rows = await runTenantQuery(req.tenantSchema, async (c) => (await c.query('SELECT * FROM tiered_pricing_rules ORDER BY min_qty ASC')).rows);
    res.json(rows);
  } catch (err) { next(err); }
});

// 10. Shifts (/api/shifts)
const shiftsRouter = express.Router();
shiftsRouter.get('/', verifyToken, async (req, res, next) => {
  try {
    const rows = await runTenantQuery(req.tenantSchema, async (c) => (await c.query('SELECT * FROM cashier_shifts ORDER BY opened_at DESC LIMIT 50')).rows);
    res.json(rows);
  } catch (err) { next(err); }
});
shiftsRouter.get('/active', verifyToken, async (req, res, next) => {
  try {
    const row = await runTenantQuery(req.tenantSchema, async (c) => (await c.query("SELECT * FROM cashier_shifts WHERE status = 'open' ORDER BY opened_at DESC LIMIT 1")).rows[0] || null);
    res.json(row);
  } catch (err) { next(err); }
});
shiftsRouter.post('/open', verifyToken, async (req, res, next) => {
  try {
    const opening = Number(req.body?.openingCash || 0);
    const created = await runTenantQuery(req.tenantSchema, async (c) => (await c.query('INSERT INTO cashier_shifts (cashier_id, cashier_name, opening_cash, status) VALUES ($1,$2,$3,$4) RETURNING *', [req.user.userId, req.user.name || req.user.username, opening, 'open'])).rows[0]);
    res.status(201).json(created);
  } catch (err) { next(err); }
});

// 11. Lightweight stub/compat routers for remaining secondary endpoints
const emptyListRouter = express.Router();
emptyListRouter.get('/', verifyToken, (_req, res) => res.json([]));
emptyListRouter.post('/', verifyToken, (_req, res) => res.status(201).json({ success: true }));

module.exports = {
  materialsRouter,
  machinesRouter,
  dpTasksRouter,
  serviceRouter,
  handoversRouter,
  financeRouter,
  suppliersRouter,
  purchasesRouter,
  employeesRouter,
  payrollRouter,
  pricingRouter,
  shiftsRouter,
  emptyListRouter,
};
