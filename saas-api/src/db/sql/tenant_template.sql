-- Tenant schema template for POS Percetakan SaaS
-- Executed inside SET LOCAL search_path TO "<tenant_schema>", public

CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    username VARCHAR(60) UNIQUE NOT NULL,
    email VARCHAR(150),
    name VARCHAR(120) NOT NULL,
    password_hash TEXT NOT NULL,
    role VARCHAR(20) NOT NULL DEFAULT 'kasir',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS categories (
    id VARCHAR(64) PRIMARY KEY,
    name VARCHAR(100) NOT NULL,
    emoji VARCHAR(16) DEFAULT '🖨️',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS products (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    code VARCHAR(60) UNIQUE NOT NULL,
    name VARCHAR(150) NOT NULL,
    category_id VARCHAR(64) REFERENCES categories(id) ON DELETE SET NULL,
    buy_price NUMERIC(14, 2) NOT NULL DEFAULT 0,
    sell_price NUMERIC(14, 2) NOT NULL DEFAULT 0,
    stock NUMERIC(14, 2) NOT NULL DEFAULT 0,
    min_stock NUMERIC(14, 2) NOT NULL DEFAULT 5,
    unit VARCHAR(30) NOT NULL DEFAULT 'pcs',
    emoji VARCHAR(16) DEFAULT '📄',
    image_url TEXT,
    is_service BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_name ON products (LOWER(name));
CREATE INDEX IF NOT EXISTS idx_products_category ON products (category_id);

CREATE TABLE IF NOT EXISTS customers (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name VARCHAR(150) NOT NULL,
    phone VARCHAR(40),
    company VARCHAR(150),
    address TEXT,
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_customers_name ON customers (LOWER(name));

CREATE TABLE IF NOT EXISTS transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    invoice_number VARCHAR(60) UNIQUE NOT NULL,
    customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
    customer_name VARCHAR(150),
    cashier_id UUID REFERENCES users(id) ON DELETE SET NULL,
    subtotal NUMERIC(14, 2) NOT NULL DEFAULT 0,
    discount NUMERIC(14, 2) NOT NULL DEFAULT 0,
    tax NUMERIC(14, 2) NOT NULL DEFAULT 0,
    total NUMERIC(14, 2) NOT NULL DEFAULT 0,
    paid_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
    change_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
    remaining_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
    payment_method VARCHAR(30) NOT NULL DEFAULT 'cash',
    payment_status VARCHAR(20) NOT NULL DEFAULT 'paid',
    notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_transactions_created ON transactions (created_at DESC);

CREATE TABLE IF NOT EXISTS transaction_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    transaction_id UUID NOT NULL REFERENCES transactions(id) ON DELETE CASCADE,
    product_id UUID REFERENCES products(id) ON DELETE SET NULL,
    product_name VARCHAR(150) NOT NULL,
    unit VARCHAR(30) DEFAULT 'pcs',
    qty NUMERIC(14, 2) NOT NULL DEFAULT 1,
    unit_price NUMERIC(14, 2) NOT NULL DEFAULT 0,
    subtotal NUMERIC(14, 2) NOT NULL DEFAULT 0
);

CREATE TABLE IF NOT EXISTS spk (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    spk_number VARCHAR(60) UNIQUE NOT NULL,
    customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
    customer_name VARCHAR(150) NOT NULL,
    customer_phone VARCHAR(40),
    customer_company VARCHAR(150),
    product_name VARCHAR(150) NOT NULL,
    product_qty NUMERIC(14, 2) NOT NULL DEFAULT 1,
    product_unit VARCHAR(30) NOT NULL DEFAULT 'pcs',
    kategori VARCHAR(60) NOT NULL DEFAULT 'Cetak Digital',
    specs_material TEXT,
    specs_finishing TEXT,
    specs_notes TEXT,
    file_url TEXT,
    biaya_cetak NUMERIC(14, 2) NOT NULL DEFAULT 0,
    biaya_material NUMERIC(14, 2) NOT NULL DEFAULT 0,
    biaya_finishing NUMERIC(14, 2) NOT NULL DEFAULT 0,
    biaya_desain NUMERIC(14, 2) NOT NULL DEFAULT 0,
    biaya_lainnya NUMERIC(14, 2) NOT NULL DEFAULT 0,
    total_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
    dp_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
    remaining_amount NUMERIC(14, 2) NOT NULL DEFAULT 0,
    priority VARCHAR(20) NOT NULL DEFAULT 'Normal',
    status VARCHAR(30) NOT NULL DEFAULT 'pending',
    assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
    deadline DATE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_spk_status ON spk (status);
CREATE INDEX IF NOT EXISTS idx_spk_created ON spk (created_at DESC);

CREATE TABLE IF NOT EXISTS spk_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    spk_id UUID NOT NULL REFERENCES spk(id) ON DELETE CASCADE,
    status VARCHAR(30) NOT NULL,
    note TEXT,
    updated_by UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS settings (
    key VARCHAR(80) PRIMARY KEY,
    value TEXT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Extended POS modules (Materials, Machines, Printing Queue, Service, Finance, Payroll, Shifts, etc.)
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
    spk_id UUID REFERENCES spk(id) ON DELETE SET NULL,
    customer_name VARCHAR(150) NOT NULL,
    product_name VARCHAR(150) NOT NULL,
    qty NUMERIC(14, 2) NOT NULL DEFAULT 1,
    unit VARCHAR(30) DEFAULT 'pcs',
    specs TEXT,
    status VARCHAR(30) NOT NULL DEFAULT 'produksi',
    priority VARCHAR(20) DEFAULT 'Normal',
    assigned_to UUID REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS service_orders (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    ticket_number VARCHAR(60) UNIQUE NOT NULL,
    customer_id UUID REFERENCES customers(id) ON DELETE SET NULL,
    customer_name VARCHAR(150) NOT NULL,
    customer_phone VARCHAR(40),
    machine_info VARCHAR(150) NOT NULL,
    serial_number VARCHAR(80),
    complaint TEXT,
    diagnosis TEXT,
    technician_id UUID REFERENCES users(id) ON DELETE SET NULL,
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
    created_by UUID REFERENCES users(id) ON DELETE SET NULL,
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
    supplier_id UUID REFERENCES suppliers(id) ON DELETE SET NULL,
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
    employee_id UUID REFERENCES employees(id) ON DELETE CASCADE,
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
    cashier_id UUID REFERENCES users(id) ON DELETE SET NULL,
    cashier_name VARCHAR(120),
    opening_cash NUMERIC(14, 2) NOT NULL DEFAULT 0,
    closing_cash NUMERIC(14, 2),
    status VARCHAR(20) NOT NULL DEFAULT 'open',
    opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    closed_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS stock_movements (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    item_type VARCHAR(20) NOT NULL DEFAULT 'product',
    item_id UUID,
    item_name VARCHAR(150),
    qty_change NUMERIC(14, 2) NOT NULL DEFAULT 0,
    type VARCHAR(30) NOT NULL DEFAULT 'adjustment',
    note TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS damaged_goods (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    product_id UUID REFERENCES products(id) ON DELETE SET NULL,
    product_name VARCHAR(150) NOT NULL,
    qty NUMERIC(14, 2) NOT NULL DEFAULT 1,
    reason TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS activity_log (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID,
    user_name VARCHAR(120),
    action VARCHAR(60) NOT NULL,
    detail TEXT,
    timestamp TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
