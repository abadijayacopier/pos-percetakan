function normalizeUrl(baseUrl, endpointPath) {
  const cleanBase = String(baseUrl || '').replace(/\/+$/, '');
  const p = String(endpointPath || '');
  if (p.startsWith('http://') || p.startsWith('https://')) return p;
  if (p === '/api' || p.startsWith('/api/') || p.startsWith('/api?')) {
    return `${cleanBase}${p}`;
  }
  const suffix = p.startsWith('/') ? p : `/${p}`;
  return `${cleanBase}/api${suffix}`;
}

function buildQuery(params) {
  if (!params || typeof params !== 'object') return '';
  const qs = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v !== undefined && v !== null && v !== '') {
      qs.append(k, String(v));
    }
  }
  const str = qs.toString();
  return str ? `?${str}` : '';
}

function createApiClient(baseUrl) {
  async function parseResponse(res) {
    const rawText = await res.text();
    let data = null;
    if (rawText && rawText.trim().length > 0) {
      try {
        data = JSON.parse(rawText);
      } catch {
        data = null;
      }
    }
    return {
      status: res.status,
      ok: res.ok,
      data,
      headers: res.headers,
      rawText,
    };
  }

  async function request(method, endpointPath, body = undefined, token = null, headers = {}) {
    const url = normalizeUrl(baseUrl, endpointPath);
    const reqHeaders = { ...headers };
    if (token) {
      reqHeaders.Authorization = token.startsWith('Bearer ') ? token : `Bearer ${token}`;
    }

    const fetchOpts = {
      method: method.toUpperCase(),
      headers: reqHeaders,
    };

    if (body !== undefined && body !== null && fetchOpts.method !== 'GET' && fetchOpts.method !== 'HEAD') {
      if (typeof FormData !== 'undefined' && body instanceof FormData) {
        fetchOpts.body = body;
      } else if (typeof body === 'string') {
        if (!reqHeaders['Content-Type'] && !reqHeaders['content-type']) {
          reqHeaders['Content-Type'] = 'application/json';
        }
        fetchOpts.body = body;
      } else {
        if (!reqHeaders['Content-Type'] && !reqHeaders['content-type']) {
          reqHeaders['Content-Type'] = 'application/json';
        }
        fetchOpts.body = JSON.stringify(body);
      }
    }

    const res = await fetch(url, fetchOpts);
    return parseResponse(res);
  }

  async function requestRaw(method, endpointPath, rawBody, headers = {}, token = null) {
    const url = normalizeUrl(baseUrl, endpointPath);
    const reqHeaders = {
      'Content-Type': 'application/json',
      ...headers,
    };
    if (token) {
      reqHeaders.Authorization = token.startsWith('Bearer ') ? token : `Bearer ${token}`;
    }
    const res = await fetch(url, {
      method: method.toUpperCase(),
      headers: reqHeaders,
      body: rawBody,
    });
    return parseResponse(res);
  }

  const get = (path, token = null, headers = {}) => request('GET', path, undefined, token, headers);
  const post = (path, body, token = null, headers = {}) => request('POST', path, body, token, headers);
  const put = (path, body, token = null, headers = {}) => request('PUT', path, body, token, headers);
  const patch = (path, body, token = null, headers = {}) => request('PATCH', path, body, token, headers);
  const del = (path, token = null, headers = {}) => request('DELETE', path, undefined, token, headers);

  async function login(username, password, shopId = undefined) {
    const payload = { username, password };
    if (shopId !== undefined) payload.shopId = shopId;
    const res = await post('/api/auth/login', payload);
    return {
      ...res,
      token: res.data && res.data.token ? res.data.token : null,
      user: res.data && res.data.user ? res.data.user : null,
    };
  }

  const loginAsAdmin = () => login('admin', 'admin123');
  const loginAsCashier = () => login('kasir', 'kasir123');
  const loginAsDesigner = () => login('desainer', 'desainer123');
  const loginAsTechnician = () => login('teknisi', 'teknisi123');

  return {
    baseUrl,
    request,
    requestRaw,
    get,
    post,
    put,
    patch,
    del,
    login,
    loginAsAdmin,
    loginAsCashier,
    loginAsDesigner,
    loginAsTechnician,

    health: {
      root: () => get('/api'),
      ping: () => get('/api/health/ping'),
      dbStatus: (token) => get('/api/health/db-status', token),
    },

    auth: {
      info: () => get('/api/auth/info'),
      login,
    },

    users: {
      list: (token) => get('/api/users', token),
      create: (data, token) => post('/api/users', data, token),
      update: (id, data, token) => put(`/api/users/${id}`, data, token),
      remove: (id, token) => del(`/api/users/${id}`, token),
    },

    settings: {
      getPublic: (query) => get(`/api/settings/public${buildQuery(query)}`),
      list: (token) => get('/api/settings', token),
      upsert: (items, token) => post('/api/settings', items, token),
      getLicense: (token) => get('/api/settings/license', token),
      getLogs: (token) => get('/api/settings/logs', token),
    },

    products: {
      list: (token) => get('/api/products', token),
      listPublic: (query) => get(`/api/products/public${buildQuery(query)}`),
      getById: (id, token) => get(`/api/products/${id}`, token),
      create: (data, token) => post('/api/products', data, token),
      update: (id, data, token) => put(`/api/products/${id}`, data, token),
      remove: (id, token) => del(`/api/products/${id}`, token),
      opname: (id, data, token) => post(`/api/products/${id}/opname`, data, token),
      history: (id, token) => get(`/api/products/${id}/history`, token),
      reportDamaged: (data, token) => post('/api/products/report-damaged', data, token),
      listDamaged: (token) => get('/api/products/damaged', token),
      importBulk: (items, token) => post('/api/products/import', { items }, token),
    },

    categories: {
      list: (token) => get('/api/products/categories', token),
      create: (data, token) => post('/api/products/categories', data, token),
      update: (id, data, token) => put(`/api/products/categories/${id}`, data, token),
      remove: (id, token) => del(`/api/products/categories/${id}`, token),
    },

    materials: {
      list: (token) => get('/api/materials', token),
      getById: (id, token) => get(`/api/materials/${id}`, token),
      create: (data, token) => post('/api/materials', data, token),
      update: (id, data, token) => put(`/api/materials/${id}`, data, token),
      remove: (id, token) => del(`/api/materials/${id}`, token),
      adjustStock: (id, data, token) => post(`/api/materials/${id}/stok`, data, token),
      movements: (id, token) => get(`/api/materials/${id}/movements`, token),
    },

    suppliers: {
      list: (token) => get('/api/suppliers', token),
      create: (data, token) => post('/api/suppliers', data, token),
      update: (id, data, token) => put(`/api/suppliers/${id}`, data, token),
      remove: (id, token) => del(`/api/suppliers/${id}`, token),
    },

    purchases: {
      list: (token) => get('/api/purchases', token),
      getById: (id, token) => get(`/api/purchases/${id}`, token),
      create: (data, token) => post('/api/purchases', data, token),
      remove: (id, token) => del(`/api/purchases/${id}`, token),
    },

    customers: {
      list: (token) => get('/api/customers', token),
      history: (id, token) => get(`/api/customers/${id}/history`, token),
      create: (data, token) => post('/api/customers', data, token),
      update: (id, data, token) => put(`/api/customers/${id}`, data, token),
      remove: (id, token) => del(`/api/customers/${id}`, token),
    },

    transactions: {
      list: (token) => get('/api/transactions', token),
      today: (token) => get('/api/transactions/history/today', token),
      getById: (id, token) => get(`/api/transactions/${id}`, token),
      create: (data, token) => post('/api/transactions', data, token),
      update: (id, data, token) => put(`/api/transactions/${id}`, data, token),
      pay: (id, data, token) => put(`/api/transactions/${id}/pay`, data, token),
      cancelSettlement: (id, token) => put(`/api/transactions/${id}/cancel-settlement`, {}, token),
      remove: (id, token) => del(`/api/transactions/${id}`, token),
      fotocopyPrices: (token) => get('/api/transactions/fotocopy-prices', token),
    },

    shifts: {
      current: (token) => get('/api/shifts/current', token),
      open: (data, token) => post('/api/shifts/open', data, token),
      close: (data, token) => post('/api/shifts/close', data, token),
      summary: (id, token) => get(`/api/shifts/${id}/summary`, token),
    },

    spk: {
      list: (query, token) => get(`/api/spk${buildQuery(query)}`, token),
      getById: (id, token) => get(`/api/spk/${id}`, token),
      create: (data, token) => post('/api/spk', data, token),
      updateStatus: (id, status, token) => patch(`/api/spk/${id}/status`, { status }, token),
      finalize: (id, data, token) => patch(`/api/spk/${id}/finalize`, data, token),
      pay: (id, data, token) => post(`/api/spk/${id}/pay`, data, token),
      handover: (id, data, token) => post(`/api/spk/${id}/handover`, data, token),
      remove: (id, token) => del(`/api/spk/${id}`, token),
    },

    dpTasks: {
      list: (token) => get('/api/dp-tasks', token),
      getById: (id, token) => get(`/api/dp-tasks/${id}`, token),
      create: (data, token) => post('/api/dp-tasks', data, token),
      update: (id, data, token) => put(`/api/dp-tasks/${id}`, data, token),
      updateStatus: (id, status, token) => patch(`/api/dp-tasks/${id}/status`, { status }, token),
      pay: (id, data, token) => post(`/api/dp-tasks/${id}/pay`, data, token),
      remove: (id, token) => del(`/api/dp-tasks/${id}`, token),
    },

    offsetOrders: {
      formData: (token) => get('/api/offset-orders/form-data', token),
      create: (data, token) => post('/api/offset-orders', data, token),
    },

    handovers: {
      list: (token) => get('/api/handovers', token),
      create: (data, token) => post('/api/handovers', data, token),
    },

    service: {
      list: (token) => get('/api/service', token),
      getById: (id, token) => get(`/api/service/${id}`, token),
      create: (data, token) => post('/api/service', data, token),
      update: (id, data, token) => put(`/api/service/${id}`, data, token),
      updateStatus: (id, status, token) => patch(`/api/service/${id}/status`, { status }, token),
      pay: (id, data, token) => post(`/api/service/${id}/pay`, data, token),
      remove: (id, token) => del(`/api/service/${id}`, token),
    },

    machines: {
      list: (token) => get('/api/machines', token),
      statusSummary: (token) => get('/api/machines/status-summary', token),
      create: (data, token) => post('/api/machines', data, token),
      update: (id, data, token) => put(`/api/machines/${id}`, data, token),
      remove: (id, token) => del(`/api/machines/${id}`, token),
    },

    employees: {
      list: (token) => get('/api/employees', token),
      create: (data, token) => post('/api/employees', data, token),
      update: (id, data, token) => put(`/api/employees/${id}`, data, token),
      remove: (id, token) => del(`/api/employees/${id}`, token),
    },

    payroll: {
      listAttendance: (query, token) => get(`/api/payroll/attendance${buildQuery(query)}`, token),
      createAttendance: (records, token) => post('/api/payroll/attendance', { records }, token),
      listLoans: (query, token) => get(`/api/payroll/loans${buildQuery(query)}`, token),
      createLoan: (data, token) => post('/api/payroll/loans', data, token),
      listSalaries: (query, token) => get(`/api/payroll/salaries${buildQuery(query)}`, token),
      generateSalaries: (data, token) => post('/api/payroll/salaries/generate', data, token),
      paySalary: (id, data, token) => post(`/api/payroll/salaries/pay/${id}`, data, token),
    },

    pricing: {
      formData: (token) => get('/api/pricing/form-data', token),
      getRules: (productId, token) => get(`/api/pricing/rules/${productId}`, token),
      saveRules: (data, token) => post('/api/pricing/rules', data, token),
      calculate: (data, token) => post('/api/pricing/calculate', data, token),
      binding: (token) => get('/api/pricing/binding', token),
      print: (token) => get('/api/pricing/print', token),
    },

    finance: {
      list: (token) => get('/api/finance', token),
      stats: (token) => get('/api/finance/stats', token),
      create: (data, token) => post('/api/finance', data, token),
      update: (id, data, token) => put(`/api/finance/${id}`, data, token),
      remove: (id, token) => del(`/api/finance/${id}`, token),
      reconcile: (token) => post('/api/finance/reconcile', {}, token),
    },

    dashboard: {
      stats: (query, token) => get(`/api/dashboard/stats${buildQuery(query)}`, token),
    },

    reports: {
      salesSummary: (query, token) => get(`/api/reports/sales-summary${buildQuery(query)}`, token),
      profitLoss: (query, token) => get(`/api/reports/profit-loss${buildQuery(query)}`, token),
      products: (query, token) => get(`/api/reports/products${buildQuery(query)}`, token),
      stockMovements: (query, token) => get(`/api/reports/stock-movements${buildQuery(query)}`, token),
      stockSummary: (query, token) => get(`/api/reports/stock-summary${buildQuery(query)}`, token),
      customers: (query, token) => get(`/api/reports/customers${buildQuery(query)}`, token),
      tax: (query, token) => get(`/api/reports/tax${buildQuery(query)}`, token),
      payroll: (query, token) => get(`/api/reports/payroll${buildQuery(query)}`, token),
    },
  };
}

module.exports = {
  createApiClient,
  normalizeUrl,
  buildQuery,
};
