import api from './api';

const DB_NAME = 'pos_abadi_offline';
const DB_VERSION = 1;
const STORE_NAME = 'pending_transactions';
const FALLBACK_STORAGE_KEY = 'pos_abadi_offline_fallback';

export const OFFLINE_QUEUE_EVENT = 'pos:offline-queue-changed';

const memoryFallback = new Map();
let activeSyncPromise = null;

function generateId(prefix = 'offline') {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
        return `${prefix}-${crypto.randomUUID()}`;
    }
    return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

function normalizeIsoDate(rawDate) {
    if (typeof rawDate === 'string' && rawDate.includes('T') && !Number.isNaN(Date.parse(rawDate))) {
        return rawDate;
    }
    if (rawDate !== undefined && rawDate !== null && rawDate !== '') {
        const parsed = new Date(rawDate);
        if (!Number.isNaN(parsed.getTime())) {
            return parsed.toISOString();
        }
    }
    return new Date().toISOString();
}

function emitQueueChanged() {
    if (typeof window !== 'undefined' && typeof window.dispatchEvent === 'function') {
        window.dispatchEvent(new CustomEvent(OFFLINE_QUEUE_EVENT));
    }
}

function readFallbackList() {
    try {
        if (typeof localStorage !== 'undefined') {
            const raw = localStorage.getItem(FALLBACK_STORAGE_KEY);
            if (raw) {
                const parsed = JSON.parse(raw);
                if (Array.isArray(parsed)) {
                    memoryFallback.clear();
                    parsed.forEach((item) => {
                        if (item?.id) memoryFallback.set(item.id, item);
                    });
                    return parsed;
                }
            }
        }
    } catch {
        /* fallback ke memori in-process */
    }
    return Array.from(memoryFallback.values());
}

function writeFallbackList(records) {
    memoryFallback.clear();
    records.forEach((item) => {
        if (item?.id) memoryFallback.set(item.id, item);
    });
    try {
        if (typeof localStorage !== 'undefined') {
            localStorage.setItem(FALLBACK_STORAGE_KEY, JSON.stringify(records));
        }
    } catch {
        /* abaikan jika localStorage tidak tersedia / penuh */
    }
}

function openDatabase() {
    return new Promise((resolve, reject) => {
        if (typeof indexedDB === 'undefined') {
            reject(new Error('IndexedDB unavailable'));
            return;
        }
        try {
            const request = indexedDB.open(DB_NAME, DB_VERSION);
            request.onupgradeneeded = () => {
                const db = request.result;
                if (!db.objectStoreNames.contains(STORE_NAME)) {
                    const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
                    store.createIndex('createdAt', 'createdAt', { unique: false });
                    store.createIndex('status', 'status', { unique: false });
                }
            };
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB'));
            request.onblocked = () => reject(new Error('IndexedDB blocked'));
        } catch (err) {
            reject(err);
        }
    });
}

async function withStore(mode, callback) {
    let db;
    try {
        db = await openDatabase();
    } catch {
        return null;
    }

    try {
        return await new Promise((resolve, reject) => {
            const tx = db.transaction(STORE_NAME, mode);
            const store = tx.objectStore(STORE_NAME);
            const result = callback(store, tx);

            tx.oncomplete = () => resolve(result?._value !== undefined ? result._value : result);
            tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction failed'));
            tx.onabort = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
        });
    } finally {
        db.close();
    }
}

function sortByCreatedAtAsc(list) {
    return [...list].sort((a, b) => String(a.createdAt || '').localeCompare(String(b.createdAt || '')));
}

async function getAllRecords() {
    const idbRecords = await withStore('readonly', (store) => {
        const holder = { _value: [] };
        const req = store.getAll();
        req.onsuccess = () => {
            holder._value = Array.isArray(req.result) ? req.result : [];
        };
        return holder;
    });

    if (idbRecords !== null) {
        return sortByCreatedAtAsc(idbRecords);
    }
    return sortByCreatedAtAsc(readFallbackList());
}

async function putRecord(record) {
    const saved = await withStore('readwrite', (store) => {
        const holder = { _value: record };
        store.put(record);
        return holder;
    });

    if (saved !== null) {
        return saved;
    }

    const list = readFallbackList();
    const idx = list.findIndex((item) => item.id === record.id);
    if (idx >= 0) {
        list[idx] = record;
    } else {
        list.push(record);
    }
    writeFallbackList(list);
    return record;
}

async function deleteRecord(id) {
    const deletedFromIdb = await withStore('readwrite', (store) => {
        const holder = { _value: false };
        const getReq = store.get(id);
        getReq.onsuccess = () => {
            if (getReq.result) {
                holder._value = true;
                store.delete(id);
            }
        };
        return holder;
    });

    if (deletedFromIdb !== null) {
        return Boolean(deletedFromIdb);
    }

    const list = readFallbackList();
    const next = list.filter((item) => item.id !== id);
    if (next.length === list.length) {
        return false;
    }
    writeFallbackList(next);
    return true;
}

export async function enqueueTransaction(payload) {
    if (!payload || typeof payload !== 'object') {
        throw new TypeError('Payload transaksi tidak valid');
    }

    const nowIso = new Date().toISOString();
    const normalizedPayload = {
        ...payload,
        date: normalizeIsoDate(payload.date),
    };

    const record = {
        id: generateId('offline'),
        clientTxId: payload.clientTxId || generateId('ctx'),
        payload: normalizedPayload,
        status: 'pending',
        attempts: 0,
        lastError: null,
        httpStatus: null,
        createdAt: nowIso,
        updatedAt: nowIso,
    };

    await putRecord(record);
    emitQueueChanged();
    return record;
}

export async function getPendingTransactions({ includeFailed = true } = {}) {
    const all = await getAllRecords();
    if (includeFailed) return all;
    return all.filter((record) => record.status !== 'failed');
}

export async function getFailedTransactions() {
    const all = await getAllRecords();
    return all.filter((record) => record.status === 'failed');
}

export async function removePendingTransaction(id) {
    if (!id) return false;
    const removed = await deleteRecord(id);
    if (removed) {
        emitQueueChanged();
    }
    return removed;
}

export async function getPendingCount() {
    const all = await getAllRecords();
    return all.filter((record) => record.status !== 'failed').length;
}

export async function retryFailedTransactions() {
    const failedList = await getFailedTransactions();
    if (failedList.length === 0) return 0;

    const nowIso = new Date().toISOString();
    for (const record of failedList) {
        await putRecord({
            ...record,
            status: 'pending',
            lastError: null,
            httpStatus: null,
            updatedAt: nowIso,
        });
    }
    emitQueueChanged();
    return failedList.length;
}

export async function syncPendingTransactions(apiClient = api) {
    if (activeSyncPromise) {
        return activeSyncPromise;
    }

    activeSyncPromise = (async () => {
        if (typeof navigator !== 'undefined' && navigator.onLine === false) {
            return {
                synced: 0,
                failed: 0,
                remaining: await getPendingCount(),
                offline: true,
                errors: [],
            };
        }

        const all = await getAllRecords();
        const queue = all.filter((record) => record.status !== 'failed');
        if (queue.length === 0) {
            return { synced: 0, failed: 0, remaining: 0, errors: [] };
        }

        let synced = 0;
        let failed = 0;
        let modified = false;
        const errors = [];

        for (const record of queue) {
            try {
                const payloadToPost = {
                    ...record.payload,
                    date: normalizeIsoDate(record.payload?.date),
                };
                await apiClient.post('/transactions', payloadToPost);
                await deleteRecord(record.id);
                synced += 1;
                modified = true;
            } catch (err) {
                const status = err?.response?.status ?? null;
                const message =
                    err?.response?.data?.message ||
                    err?.response?.data?.error ||
                    err?.message ||
                    'Gagal sinkronisasi transaksi';
                const nowIso = new Date().toISOString();

                if (status === 400 || status === 404 || status === 409 || status === 422) {
                    await putRecord({
                        ...record,
                        status: 'failed',
                        attempts: (record.attempts || 0) + 1,
                        httpStatus: status,
                        lastError: message,
                        updatedAt: nowIso,
                    });
                    failed += 1;
                    modified = true;
                    errors.push({ id: record.id, status, message });
                    continue;
                }

                if (status === 401 || status === 403) {
                    await putRecord({
                        ...record,
                        status: 'pending',
                        httpStatus: status,
                        lastError: message,
                        updatedAt: nowIso,
                    });
                    modified = true;
                    errors.push({ id: record.id, status, message });
                    break;
                }

                await putRecord({
                    ...record,
                    status: 'pending',
                    attempts: (record.attempts || 0) + 1,
                    httpStatus: status,
                    lastError: message,
                    updatedAt: nowIso,
                });
                modified = true;
                errors.push({ id: record.id, status, message });

                if (!err?.response) {
                    break;
                }
            }
        }

        if (modified) {
            emitQueueChanged();
        }

        return {
            synced,
            failed,
            remaining: await getPendingCount(),
            errors,
        };
    })().finally(() => {
        activeSyncPromise = null;
    });

    return activeSyncPromise;
}
