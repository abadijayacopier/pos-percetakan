function uniquePrefix(label = 'E2E') {
  const ts = Date.now().toString(36).toUpperCase();
  const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
  return `${label}_${ts}_${rand}`;
}

function assertOk(res, stepName) {
  if (!res.ok) {
    throw new Error(
      `seedCoreCatalog failed at ${stepName}: HTTP ${res.status} — ${res.rawText || JSON.stringify(res.data)}`
    );
  }
}

async function seedCoreCatalog(apiClient, adminToken, options = {}) {
  const prefix = options.prefix || uniquePrefix('E2E');
  const stock = options.stock ?? 50;

  // 1. Category
  const catPayload = {
    name: `${prefix} Kategori`,
    emoji: '📦',
    type: 'barang',
  };
  const catRes = await apiClient.categories.create(catPayload, adminToken);
  assertOk(catRes, 'create category');
  const categoryId = catRes.data?.id ?? catRes.data?.data?.id;

  // 2. Product (barang)
  const barangPayload = {
    code: `${prefix}-BRG`,
    name: `${prefix} Kertas A4`,
    categoryId,
    buyPrice: 35000,
    sellPrice: 50000,
    stock,
    minStock: 5,
    unit: 'rim',
    emoji: '📄',
    type: 'barang',
  };
  const barangRes = await apiClient.products.create(barangPayload, adminToken);
  assertOk(barangRes, 'create barang product');
  const barangId = barangRes.data?.id ?? barangRes.data?.data?.id;

  // 3. Product (jasa)
  const jasaPayload = {
    code: `${prefix}-JASA`,
    name: `${prefix} Jasa Jilid`,
    categoryId,
    buyPrice: 2000,
    sellPrice: 10000,
    stock: 0,
    minStock: 0,
    unit: 'pcs',
    emoji: '🖨️',
    type: 'jasa',
  };
  const jasaRes = await apiClient.products.create(jasaPayload, adminToken);
  assertOk(jasaRes, 'create jasa product');
  const jasaId = jasaRes.data?.id ?? jasaRes.data?.data?.id;

  // 4. Material
  const materialPayload = {
    nama_bahan: `${prefix} Flexi 280gr`,
    kategori: 'Banner',
    satuan: 'm2',
    harga_modal: 12000,
    harga_jual: 25000,
    stok_saat_ini: 100,
    stok_minimum: 10,
    barcode: `${prefix}-MAT`,
  };
  const matRes = await apiClient.materials.create(materialPayload, adminToken);
  assertOk(matRes, 'create material');
  const materialId = matRes.data?.id ?? matRes.data?.data?.id;

  // 5. Supplier
  const supplierPayload = {
    name: `${prefix} Supplier Jaya`,
    contact_person: 'Budi',
    phone: '081298765432',
    address: 'Jl. Percetakan No. 10',
    notes: 'Seeded by E2E',
  };
  const supRes = await apiClient.suppliers.create(supplierPayload, adminToken);
  assertOk(supRes, 'create supplier');
  const supplierId = supRes.data?.data?.id ?? supRes.data?.id;

  // 6. Customer
  const customerPayload = {
    name: `${prefix} Pelanggan`,
    phone: '081234567890',
    address: 'Jl. Merdeka No. 1',
    type: 'walkin',
  };
  const custRes = await apiClient.customers.create(customerPayload, adminToken);
  assertOk(custRes, 'create customer');
  const customerId = custRes.data?.id ?? custRes.data?.data?.id;

  // 7. Employee
  const employeePayload = {
    name: `${prefix} Karyawan`,
    nik: `${Date.now().toString().slice(-10)}`,
    phone: '081345678901',
    address: 'Jl. Karyawan No. 2',
    position: 'Operator Cetak',
    salary_type: 'monthly',
    base_salary: 2500000,
    hourly_rate: 15000,
  };
  const empRes = await apiClient.employees.create(employeePayload, adminToken);
  assertOk(empRes, 'create employee');
  const employeeId = empRes.data?.id ?? empRes.data?.data?.id;

  return {
    prefix,
    category: { id: categoryId, ...catPayload },
    productBarang: { id: barangId, ...barangPayload },
    productJasa: { id: jasaId, ...jasaPayload },
    material: { id: materialId, ...materialPayload },
    supplier: { id: supplierId, ...supplierPayload },
    customer: { id: customerId, ...customerPayload },
    employee: { id: employeeId, ...employeePayload },
  };
}

module.exports = {
  uniquePrefix,
  seedCoreCatalog,
};
