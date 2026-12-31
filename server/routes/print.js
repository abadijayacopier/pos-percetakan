const express = require('express');
const router = express.Router();
const { execFile } = require('child_process');
const crypto = require('crypto');
const fs = require('fs');
const path = require('path');
const { verifyToken, requireRole } = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const { receiptPrintSchema, openDrawerSchema } = require('../validations/printSchema');

// 1. Ambil daftar printer yang terinstal di Windows via PowerShell
router.get('/printers', verifyToken, (req, res) => {
    const args = ['-NoProfile', '-Command', 'Get-Printer | Select-Object -ExpandProperty Name'];

    execFile('powershell.exe', args, { timeout: 10000 }, (error, stdout) => {
        if (error) {
            console.error(`ExecFile error: ${error}`);
            return res.status(500).json({ message: 'Gagal membaca daftar printer', printers: [] });
        }

        const printers = stdout
            .split('\n')
            .map((p) => p.trim())
            .filter((p) => p.length > 0);

        res.json(printers);
    });
});

// 2. Menerima payload TXT struk dan membidik printer (tanpa interpolasi shell)
router.post('/receipt', verifyToken, requireRole(['kasir', 'admin']), validate(receiptPrintSchema), (req, res) => {
    try {
        const { text, printerName, raw, mode, paperSize } = req.body;

        const tmpDir = path.join(__dirname, '../temp');
        if (!fs.existsSync(tmpDir)) {
            fs.mkdirSync(tmpDir, { recursive: true });
        }

        const fileName = `receipt-${crypto.randomUUID()}.txt`;
        const filePath = path.join(tmpDir, fileName);
        fs.writeFileSync(filePath, text, 'utf8');

        let args;
        if (raw || mode === 'raw') {
            const scriptPath = path.join(__dirname, '../scripts/raw-print.ps1');
            args = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptPath, '-PrinterName', printerName, '-FilePath', filePath];
        } else if (mode === 'inkjet') {
            const scriptPath = path.join(__dirname, '../scripts/inkjet-print.ps1');
            args = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptPath, '-PrinterName', printerName, '-FilePath', filePath, '-PaperSize', paperSize || 'A4'];
        } else {
            const scriptPath = path.join(__dirname, '../scripts/normal-print.ps1');
            args = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptPath, '-PrinterName', printerName, '-FilePath', filePath];
        }

        execFile('powershell.exe', args, { timeout: 15000 }, (error) => {
            fs.unlink(filePath, (err) => {
                if (err) console.error(`Gagal menghapus file temporer ${filePath}: `, err);
            });

            if (error) {
                console.error('Error mencetak struk: ', error);
                return res.status(500).json({ message: 'Proses cetak ke hardware gagal.' });
            }

            res.json({ message: 'Struk berhasil dikirim ke printer!' });
        });
    } catch (err) {
        console.error(err);
        res.status(500).json({ message: 'Server backend gagal memproses struk cetak' });
    }
});

// 3. Kick Cash Drawer (ESC/POS command)
router.post('/open-drawer', verifyToken, requireRole(['kasir', 'admin']), validate(openDrawerSchema), (req, res) => {
    try {
        const { printerName } = req.body;

        const drawerCommand = Buffer.from([0x1B, 0x70, 0x00, 0x19, 0xFA]).toString('binary');
        const tmpDir = path.join(__dirname, '../temp');
        if (!fs.existsSync(tmpDir)) {
            fs.mkdirSync(tmpDir, { recursive: true });
        }

        const fileName = `drawer-${crypto.randomUUID()}.txt`;
        const filePath = path.join(tmpDir, fileName);
        fs.writeFileSync(filePath, drawerCommand, 'binary');

        const scriptPath = path.join(__dirname, '../scripts/raw-print.ps1');
        const args = ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', scriptPath, '-PrinterName', printerName, '-FilePath', filePath];

        execFile('powershell.exe', args, { timeout: 15000 }, (error) => {
            fs.unlink(filePath, () => {});
            if (error) return res.status(500).json({ message: 'Gagal membuka laci' });
            res.json({ message: 'Laci berhasil dibuka' });
        });
    } catch (err) {
        res.status(500).json({ message: 'Server error' });
    }
});

module.exports = router;
