// ============================================
// CENTRALIZED FORMATTERS — POS FOTOCOPY ABADI JAYA
// ============================================

export const formatNumber = (num) => {
    if (num == null || isNaN(num)) return '0';
    return Math.round(Number(num) || 0).toLocaleString('id-ID');
};

export const formatRupiah = (num) => {
    if (num == null || isNaN(num)) return 'Rp 0';
    return 'Rp ' + Math.round(Number(num) || 0).toLocaleString('id-ID');
};

export const formatCurrency = formatRupiah;

const parseLocalSafeDate = (dateInput) => {
    if (!dateInput) return null;
    let validDate = dateInput;
    if (typeof validDate === 'string' && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}/.test(validDate)) {
        validDate = validDate.replace(' ', 'T');
    }
    const d = new Date(validDate);
    return isNaN(d.getTime()) ? null : d;
};

export const formatDate = (date, formatOrWithTime = false) => {
    if (!date) return '-';
    const d = parseLocalSafeDate(date);
    if (!d) return typeof date === 'string' && !date.includes('Invalid') ? date : '-';

    if (formatOrWithTime === 'dd/MM/yyyy') {
        const day = String(d.getDate()).padStart(2, '0');
        const month = String(d.getMonth() + 1).padStart(2, '0');
        return `${day}/${month}/${d.getFullYear()}`;
    }

    if (formatOrWithTime === 'long') {
        return d.toLocaleDateString('id-ID', {
            day: '2-digit',
            month: 'long',
            year: 'numeric',
        });
    }

    if (formatOrWithTime === true || formatOrWithTime === 'dd MMM yyyy HH:mm') {
        return d.toLocaleString('id-ID', {
            day: '2-digit',
            month: 'short',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
        }).replace(/\./g, ':');
    }

    return d.toLocaleDateString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
    });
};

export const formatDateTime = (dateStr) => {
    if (!dateStr) return '-';
    const d = parseLocalSafeDate(dateStr);
    if (!d) return typeof dateStr === 'string' && !dateStr.includes('Invalid') ? dateStr : '-';

    return d.toLocaleString('id-ID', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
    }).replace(/\./g, ':');
};

export const formatTime = (date, withSeconds = false) => {
    if (!date) return withSeconds ? '--:--:--' : '-';
    const d = parseLocalSafeDate(date);
    if (!d) return '-';
    const options = withSeconds
        ? { hour: '2-digit', minute: '2-digit', second: '2-digit' }
        : { hour: '2-digit', minute: '2-digit' };
    return d.toLocaleTimeString('id-ID', options).replace(/\./g, ':');
};

export const toLocalDateKey = (dateInput = new Date()) => {
    const d = parseLocalSafeDate(dateInput);
    if (!d) return '';
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${y}-${m}-${day}`;
};

export const formatCompactAxis = (val) => {
    const num = Number(val) || 0;
    if (num >= 1_000_000) {
        return `${(num / 1_000_000).toFixed(num % 1_000_000 === 0 ? 0 : 1)}jt`;
    }
    if (num >= 1_000) {
        return `${Math.round(num / 1_000)}rb`;
    }
    return String(num);
};
