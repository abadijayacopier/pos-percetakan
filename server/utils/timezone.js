'use strict';

const WIB_OFFSET_MS = 7 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

const STRICT_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const STRICT_DATETIME_RE = /^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/;

const pad2 = (n) => String(n).padStart(2, '0');

/**
 * Parse an input date/timestamp into a valid JS Date object without silent calendar rollover.
 * - undefined / null / '' -> current Date
 * - Date instance -> validated Date (null if invalid)
 * - YYYY-MM-DD -> interpreted as 00:00:00+07:00 (Asia/Jakarta)
 * - YYYY-MM-DD[T ]HH:mm(:ss(.sss)?) without tz -> interpreted as Asia/Jakarta (+07:00)
 * - Full ISO-8601 with Z or +/-HH(:)?MM -> parsed in its explicit offset
 * Returns null for invalid strings/rollovers/non-date types.
 */
function parseToDate(input) {
    if (input === undefined || input === null || input === '') {
        return new Date();
    }

    if (input instanceof Date) {
        return Number.isNaN(input.getTime()) ? null : new Date(input.getTime());
    }

    if (typeof input !== 'string') {
        return null;
    }

    const s = input.trim();
    if (!s || !STRICT_DATETIME_RE.test(s)) {
        return null;
    }

    const m = s.match(
        /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.\d+)?)?(Z|[+-]\d{2}:?\d{2})?)?$/
    );
    if (!m) {
        return null;
    }

    const year = Number(m[1]);
    const month = Number(m[2]);
    const day = Number(m[3]);

    if (month < 1 || month > 12 || day < 1 || day > 31) {
        return null;
    }

    // Strict calendar validation (prevents e.g. 2026-02-30 or 2026-04-31 rolling over)
    const probe = new Date(Date.UTC(year, month - 1, day));
    if (
        probe.getUTCFullYear() !== year ||
        probe.getUTCMonth() + 1 !== month ||
        probe.getUTCDate() !== day
    ) {
        return null;
    }

    const hasTime = m[4] !== undefined;
    const hour = hasTime ? Number(m[4]) : 0;
    const minute = hasTime ? Number(m[5]) : 0;
    const second = m[6] !== undefined ? Number(m[6]) : 0;

    if (hour > 23 || minute > 59 || second > 59) {
        return null;
    }

    let iso;
    if (!hasTime) {
        iso = `${m[1]}-${m[2]}-${m[3]}T00:00:00+07:00`;
    } else if (!m[7]) {
        const hh = pad2(hour);
        const mm = pad2(minute);
        const ss = pad2(second);
        iso = `${m[1]}-${m[2]}-${m[3]}T${hh}:${mm}:${ss}+07:00`;
    } else {
        let tz = m[7];
        if (tz !== 'Z') {
            const tzDigits = tz.replace(':', '');
            const tzH = Number(tzDigits.slice(1, 3));
            const tzM = Number(tzDigits.slice(3, 5));
            if (tzH > 23 || tzM > 59) {
                return null;
            }
            if (!tz.includes(':')) {
                tz = `${tz.slice(0, 3)}:${tz.slice(3)}`;
            }
        }
        const fracMatch = s.match(/:\d{2}(\.\d+)/);
        const frac = fracMatch ? fracMatch[1] : '';
        iso = `${m[1]}-${m[2]}-${m[3]}T${pad2(hour)}:${pad2(minute)}:${pad2(second)}${frac}${tz}`;
    }

    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? null : d;
}

function getJakartaParts(input = new Date()) {
    const d = parseToDate(input);
    if (!d) return null;
    const shifted = new Date(d.getTime() + WIB_OFFSET_MS);
    return {
        year: shifted.getUTCFullYear(),
        month: shifted.getUTCMonth() + 1,
        day: shifted.getUTCDate(),
        hour: shifted.getUTCHours(),
        minute: shifted.getUTCMinutes(),
        second: shifted.getUTCSeconds()
    };
}

function getJakartaDateString(input = new Date()) {
    const p = getJakartaParts(input);
    if (!p) return null;
    return `${p.year}-${pad2(p.month)}-${pad2(p.day)}`;
}

function getJakartaTimestamp(input = new Date()) {
    const p = getJakartaParts(input);
    if (!p) return null;
    return `${p.year}-${pad2(p.month)}-${pad2(p.day)} ${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}`;
}

function getJakartaIsoString(input = new Date()) {
    const p = getJakartaParts(input);
    if (!p) return null;
    return `${p.year}-${pad2(p.month)}-${pad2(p.day)}T${pad2(p.hour)}:${pad2(p.minute)}:${pad2(p.second)}+07:00`;
}

function getJakartaDayBounds(dateInput = null) {
    const dateStr = (dateInput === null || dateInput === undefined || dateInput === '')
        ? getJakartaDateString()
        : getJakartaDateString(dateInput);
    if (!dateStr) return null;
    return {
        date: dateStr,
        start: `${dateStr} 00:00:00`,
        end: `${dateStr} 23:59:59`
    };
}

function getJakartaDateRange(dateFrom, dateTo, { defaultToday = false } = {}) {
    let fromStr = null;
    if (dateFrom !== undefined && dateFrom !== null && dateFrom !== '') {
        fromStr = getJakartaDateString(dateFrom);
        if (!fromStr) return null;
    } else if (defaultToday) {
        fromStr = getJakartaDateString();
    }

    let toStr = null;
    if (dateTo !== undefined && dateTo !== null && dateTo !== '') {
        toStr = getJakartaDateString(dateTo);
        if (!toStr) return null;
    } else if (defaultToday) {
        toStr = getJakartaDateString();
    }

    return {
        dateFrom: fromStr,
        dateTo: toStr,
        start: fromStr ? `${fromStr} 00:00:00` : null,
        end: toStr ? `${toStr} 23:59:59` : null
    };
}

function addJakartaDays(days, baseInput = new Date()) {
    const nDays = Number(days);
    if (!Number.isFinite(nDays)) return null;
    const d = parseToDate(baseInput);
    if (!d) return null;
    return getJakartaDateString(new Date(d.getTime() + nDays * DAY_MS));
}

module.exports = {
    WIB_OFFSET_MS,
    STRICT_DATE_RE,
    STRICT_DATETIME_RE,
    parseToDate,
    getJakartaDateString,
    getJakartaTimestamp,
    getJakartaSqlDatetime: getJakartaTimestamp,
    getJakartaIsoString,
    getJakartaDayBounds,
    getJakartaDateRange,
    addJakartaDays
};
