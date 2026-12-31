const express = require('express');
const router = express.Router();
const { verifyToken, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { sqlCurrentDate } = require('../config/database');
const {
    attendanceBatchSchema,
    createLoanSchema,
    generateSalariesSchema,
    paySalarySchema,
    updateSalarySchema
} = require('../validations/payrollSchema');
const { v4: uuidv4 } = require('uuid');
const ZKLib = require('node-zklib');
const { getJakartaDateString, getJakartaTimestamp } = require('../utils/timezone');

// --- ATTENDANCE ---

// GET attendance for a period
router.get('/attendance', verifyToken, async (req, res) => {
    try {
        const { start, end, employee_id } = req.query;
        let query = `
            SELECT a.*, e.name as employee_name
            FROM attendance a
            JOIN employees e ON a.employee_id = e.id
            WHERE 1=1
        `;
        const params = [];

        if (start && end) {
            query += ' AND a.date BETWEEN ? AND ?';
            params.push(start, end);
        }
        if (employee_id) {
            query += ' AND a.employee_id = ?';
            params.push(employee_id);
        }

        query += ' ORDER BY a.date DESC';
        const [rows] = await req.db.query(query, params);
        res.json(rows);
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Gagal mengambil data absensi' });
    }
});

// POST attendance (Manual or Bulk)
router.post('/attendance', verifyToken, requireRole(['admin', 'operator']), validate(attendanceBatchSchema), async (req, res) => {
    const conn = await req.db.getConnection();
    try {
        await conn.beginTransaction();
        const { records } = req.body;

        for (const r of records) {
            const [empRows] = await conn.query('SELECT id FROM employees WHERE id = ?', [r.employee_id]);
            if (empRows.length === 0) {
                await conn.rollback();
                return res.status(404).json({ message: `Karyawan ${r.employee_id} tidak ditemukan` });
            }

            await conn.query(`
                INSERT INTO attendance (employee_id, date, clock_in, clock_out, work_hours, notes)
                VALUES (?, ?, ?, ?, ?, ?)
            `, [r.employee_id, r.date, r.clock_in || null, r.clock_out || null, Number(r.work_hours) || 0, r.notes || null]);
        }

        await conn.commit();
        res.status(201).json({ message: 'Data absensi berhasil disimpan', count: records.length });
    } catch (e) {
        await conn.rollback();
        console.error(e);
        res.status(500).json({ message: 'Gagal menyimpan data absensi' });
    } finally {
        conn.release();
    }
});

// POST Sync from Fingerprint Machine
router.post('/attendance/sync-machine', verifyToken, requireRole(['admin']), async (req, res) => {
    let zkInstance = null;
    try {
        // 1. Get settings
        const [settings] = await req.db.query("SELECT `key`, `value` FROM settings WHERE `key` IN ('fingerprint_ip', 'fingerprint_port')");
        const config = {};
        settings.forEach(s => { config[s.key] = s.value; });

        const ip = config.fingerprint_ip || '192.168.1.201';
        const port = parseInt(config.fingerprint_port, 10) || 4370;

        console.log(`Connecting to Fingerprint Machine at ${ip}:${port}...`);

        zkInstance = new ZKLib(ip, port, 10000, 4000);
        await zkInstance.createSocket();

        const logs = await zkInstance.getAttendances();
        console.log(`Fetched ${logs.data.length} logs from machine.`);

        // 2. Get all employees with NIK
        const [employees] = await req.db.query('SELECT id, nik FROM employees WHERE nik IS NOT NULL AND is_active = 1');
        const nikMap = {};
        employees.forEach(e => { nikMap[e.nik] = e.id; });

        let syncCount = 0;
        const dailyLogs = {};

        for (const log of logs.data) {
            const employeeId = nikMap[log.deviceUserId];
            if (!employeeId) continue;

            const fullDate = new Date(log.recordTime);
            const dateStr = getJakartaDateString(fullDate);
            if (!dateStr) continue;
            const key = `${employeeId}_${dateStr}`;

            if (!dailyLogs[key]) {
                dailyLogs[key] = {
                    employee_id: employeeId,
                    date: dateStr,
                    clock_in: fullDate,
                    clock_out: fullDate
                };
            } else {
                if (fullDate < dailyLogs[key].clock_in) dailyLogs[key].clock_in = fullDate;
                if (fullDate > dailyLogs[key].clock_out) dailyLogs[key].clock_out = fullDate;
            }
        }

        for (const key in dailyLogs) {
            const data = dailyLogs[key];
            const diffMs = data.clock_out - data.clock_in;
            const workHours = Math.round((diffMs / (1000 * 60 * 60)) * 100) / 100;

            const [existing] = await req.db.query('SELECT id FROM attendance WHERE employee_id = ? AND date = ?', [data.employee_id, data.date]);

            const clockInStr = getJakartaTimestamp(data.clock_in);
            const clockOutStr = getJakartaTimestamp(data.clock_out);

            if (existing.length > 0) {
                await req.db.query(`
                    UPDATE attendance
                    SET clock_in = ?, clock_out = ?, work_hours = ?, notes = 'Synced from Machine'
                    WHERE employee_id = ? AND date = ?
                `, [clockInStr, clockOutStr, workHours, data.employee_id, data.date]);
            } else {
                await req.db.query(`
                    INSERT INTO attendance (employee_id, date, clock_in, clock_out, work_hours, notes)
                    VALUES (?, ?, ?, ?, ?, 'Synced from Machine')
                `, [data.employee_id, data.date, clockInStr, clockOutStr, workHours]);
            }
            syncCount++;
        }

        await zkInstance.disconnect();
        res.json({ message: `Berhasil sinkronisasi ${syncCount} data absensi dari mesin.` });
    } catch (e) {
        console.error('Fingerprint Sync Error:', e);
        if (zkInstance) try { await zkInstance.disconnect(); } catch (err) {}
        res.status(500).json({ message: 'Gagal terhubung ke mesin sidik jari: ' + e.message });
    }
});

// --- LOANS (KASBON) ---

// GET all loans
router.get('/loans', verifyToken, async (req, res) => {
    try {
        const { employee_id, status } = req.query;
        let query = `
            SELECT l.*, e.name as employee_name
            FROM employee_loans l
            JOIN employees e ON l.employee_id = e.id
            WHERE 1=1
        `;
        const params = [];

        if (employee_id) {
            query += ' AND l.employee_id = ?';
            params.push(employee_id);
        }
        if (status) {
            query += ' AND l.status = ?';
            params.push(status);
        }

        query += ' ORDER BY l.date DESC';
        const [rows] = await req.db.query(query, params);
        res.json(rows);
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Gagal mengambil data pinjaman' });
    }
});

// POST new loan
router.post('/loans', verifyToken, requireRole(['admin']), validate(createLoanSchema), async (req, res) => {
    try {
        const { employee_id, amount, date, description } = req.body;
        const [empRows] = await req.db.query('SELECT id FROM employees WHERE id = ?', [employee_id]);
        if (empRows.length === 0) {
            return res.status(404).json({ message: 'Karyawan tidak ditemukan' });
        }

        const id = uuidv4();
        const numericAmount = Number(amount);

        await req.db.query(`
            INSERT INTO employee_loans (id, employee_id, amount, remaining_amount, date, description, status)
            VALUES (?, ?, ?, ?, ?, ?, 'unpaid')
        `, [id, employee_id, numericAmount, numericAmount, date, description || null]);

        res.status(201).json({ id, message: 'Pinjaman berhasil dicatat' });
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Gagal mencatat pinjaman' });
    }
});

// --- SALARIES (PAYROLL) ---

// GET salary slips
router.get('/salaries', verifyToken, async (req, res) => {
    try {
        const { month, year } = req.query;
        let query = `
            SELECT s.*, e.name as employee_name, e.position
            FROM salaries s
            JOIN employees e ON s.employee_id = e.id
            WHERE 1=1
        `;
        const params = [];

        if (month) {
            query += ' AND s.period_month = ?';
            params.push(month);
        }
        if (year) {
            query += ' AND s.period_year = ?';
            params.push(year);
        }

        query += ' ORDER BY s.period_year DESC, s.period_month DESC';
        const [rows] = await req.db.query(query, params);
        res.json(rows);
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Gagal mengambil data gaji' });
    }
});

// POST Generate Salary Slips for a Month
router.post('/salaries/generate', verifyToken, requireRole(['admin']), validate(generateSalariesSchema), async (req, res) => {
    const conn = await req.db.getConnection();
    try {
        await conn.beginTransaction();
        const { month, year } = req.body;

        const [employees] = await conn.query('SELECT * FROM employees WHERE is_active = 1');

        let generatedCount = 0;

        for (const emp of employees) {
            const [existing] = await conn.query(
                'SELECT id FROM salaries WHERE employee_id = ? AND period_month = ? AND period_year = ?',
                [emp.id, month, year]
            );
            if (existing.length > 0) continue;

            await conn.query("SELECT * FROM employee_loans WHERE employee_id = ? AND status != 'paid'", [emp.id]);

            const id = uuidv4();
            const base = Number(emp.base_salary || 0);
            const net = base;

            await conn.query(`
                INSERT INTO salaries (id, employee_id, period_month, period_year, base_processing_salary, net_salary, status)
                VALUES (?, ?, ?, ?, ?, ?, 'draft')
            `, [id, emp.id, month, year, base, net]);

            generatedCount++;
        }

        await conn.commit();
        res.json({ message: `Berhasil generate ${generatedCount} slip gaji (Draft)`, generatedCount });
    } catch (e) {
        await conn.rollback();
        console.error(e);
        res.status(500).json({ message: 'Gagal generate slip gaji' });
    } finally {
        conn.release();
    }
});

// POST Process Payment for a Salary Slip
router.post('/salaries/pay/:id', verifyToken, requireRole(['admin']), validate(paySalarySchema), async (req, res) => {
    const conn = await req.db.getConnection();
    try {
        await conn.beginTransaction();
        const { id } = req.params;
        const loan_deduction = Number(req.body.loan_deduction) || 0;
        const attendance_bonus = Number(req.body.attendance_bonus) || 0;
        const overtime_pay = Number(req.body.overtime_pay) || 0;
        const other_deductions = Number(req.body.other_deductions) || 0;

        const [slips] = await conn.query('SELECT * FROM salaries WHERE id = ?', [id]);
        if (slips.length === 0) {
            await conn.rollback();
            return res.status(404).json({ message: 'Slip gaji tidak ditemukan' });
        }
        const slip = slips[0];
        if (slip.status === 'paid') {
            await conn.rollback();
            return res.status(409).json({ message: 'Slip gaji sudah dibayar sebelumnya' });
        }

        const baseSalary = Number(slip.base_processing_salary || 0);
        const net = baseSalary + attendance_bonus + overtime_pay - loan_deduction - other_deductions;
        if (net < 0) {
            await conn.rollback();
            return res.status(400).json({ message: 'Total gaji bersih tidak boleh kurang dari 0' });
        }

        await conn.query(`
            UPDATE salaries
            SET attendance_bonus=?, overtime_pay=?, loan_deduction=?, other_deductions=?, net_salary=?, status='paid', paid_at=CURRENT_TIMESTAMP
            WHERE id=?
        `, [attendance_bonus, overtime_pay, loan_deduction, other_deductions, net, id]);

        if (loan_deduction > 0) {
            const [loans] = await conn.query(
                "SELECT * FROM employee_loans WHERE employee_id = ? AND status != 'paid' ORDER BY date ASC",
                [slip.employee_id]
            );
            let remainingToDeduct = loan_deduction;

            for (const loan of loans) {
                if (remainingToDeduct <= 0) break;

                const remainingAmt = Number(loan.remaining_amount || 0);
                const deduction = Math.min(remainingAmt, remainingToDeduct);
                const newRemaining = remainingAmt - deduction;
                const newStatus = newRemaining <= 0 ? 'paid' : 'partially_paid';

                await conn.query(
                    'UPDATE employee_loans SET remaining_amount=?, status=? WHERE id=?',
                    [newRemaining, newStatus, loan.id]
                );
                remainingToDeduct -= deduction;
            }
        }

        await conn.query(`
            INSERT INTO cash_flow (id, date, type, category, amount, description, reference_id)
            VALUES (?, ${sqlCurrentDate()}, 'out', 'Gaji Karyawan', ?, ?, ?)
        `, [uuidv4(), net, `Gaji ${slip.employee_id} Periode ${slip.period_month}/${slip.period_year}`, id]);

        await conn.commit();
        res.json({ message: 'Gaji berhasil dibayarkan and tercatat di kas', net_salary: net });
    } catch (e) {
        await conn.rollback();
        console.error(e);
        res.status(500).json({ message: 'Gagal memproses pembayaran gaji' });
    } finally {
        conn.release();
    }
});

// DELETE Salary Slip
router.delete('/salaries/:id', verifyToken, requireRole(['admin']), async (req, res) => {
    try {
        const { id } = req.params;
        const [slips] = await req.db.query('SELECT status FROM salaries WHERE id = ?', [id]);
        if (slips.length === 0) return res.status(404).json({ message: 'Slip gaji tidak ditemukan' });
        if (slips[0].status === 'paid') {
            return res.status(409).json({ message: 'Slip gaji yang sudah dibayar tidak dapat dihapus' });
        }

        await req.db.query('DELETE FROM salaries WHERE id = ?', [id]);
        res.json({ message: 'Slip gaji berhasil dihapus' });
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Gagal menghapus slip gaji' });
    }
});

// PUT Update Salary Slip (Draft)
router.put('/salaries/:id', verifyToken, requireRole(['admin']), validate(updateSalarySchema), async (req, res) => {
    try {
        const { id } = req.params;
        const [slips] = await req.db.query('SELECT * FROM salaries WHERE id = ?', [id]);
        if (slips.length === 0) return res.status(404).json({ message: 'Slip gaji tidak ditemukan' });
        const existing = slips[0];
        if (existing.status === 'paid') {
            return res.status(409).json({ message: 'Slip gaji yang sudah dibayar tidak dapat diubah' });
        }

        const baseSalary = req.body.base_processing_salary !== undefined
            ? Number(req.body.base_processing_salary)
            : Number(existing.base_processing_salary || 0);
        const attendanceBonus = req.body.attendance_bonus !== undefined
            ? Number(req.body.attendance_bonus)
            : Number(existing.attendance_bonus || 0);
        const overtimePay = req.body.overtime_pay !== undefined
            ? Number(req.body.overtime_pay)
            : Number(existing.overtime_pay || 0);
        const loanDeduction = req.body.loan_deduction !== undefined
            ? Number(req.body.loan_deduction)
            : Number(existing.loan_deduction || 0);
        const otherDeductions = req.body.other_deductions !== undefined
            ? Number(req.body.other_deductions)
            : Number(existing.other_deductions || 0);
        const status = req.body.status !== undefined ? req.body.status : (existing.status || 'draft');

        const net = baseSalary + attendanceBonus + overtimePay - loanDeduction - otherDeductions;
        if (net < 0) {
            return res.status(400).json({ message: 'Total gaji bersih tidak boleh kurang dari 0' });
        }

        await req.db.query(`
            UPDATE salaries
            SET base_processing_salary=?, attendance_bonus=?, overtime_pay=?, loan_deduction=?, other_deductions=?, net_salary=?, status=?
            WHERE id=?
        `, [baseSalary, attendanceBonus, overtimePay, loanDeduction, otherDeductions, net, status, id]);

        res.json({ message: 'Slip gaji berhasil diperbarui', net_salary: net });
    } catch (e) {
        console.error(e);
        res.status(500).json({ message: 'Gagal memperbarui slip gaji' });
    }
});

module.exports = router;
