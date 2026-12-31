import { registerPlugin } from '@capacitor/core';
import Swal from 'sweetalert2';
import { isNativeCapacitor } from './serverConfig';

const ThermalPrinter = registerPlugin('ThermalPrinter');
const SAVED_PRINTER_KEY = 'pos_android_bt_printer';

function uint8ArrayToBase64(bytes) {
    let binary = '';
    const chunkSize = 0x8000;
    for (let i = 0; i < bytes.length; i += chunkSize) {
        const sub = bytes.subarray(i, i + chunkSize);
        binary += String.fromCharCode.apply(null, sub);
    }
    return btoa(binary);
}

export function getSavedAndroidPrinter() {
    try {
        const raw = localStorage.getItem(SAVED_PRINTER_KEY);
        if (!raw) return null;
        const parsed = JSON.parse(raw);
        return parsed?.address ? parsed : null;
    } catch {
        return null;
    }
}

export function saveAndroidPrinter(printer) {
    try {
        if (printer?.address) {
            localStorage.setItem(SAVED_PRINTER_KEY, JSON.stringify(printer));
        }
    } catch {
        /* ignore storage error */
    }
}

export function clearSavedAndroidPrinter() {
    try {
        localStorage.removeItem(SAVED_PRINTER_KEY);
    } catch {
        /* ignore storage error */
    }
}

export async function pickAndroidBluetoothPrinter() {
    if (!isNativeCapacitor()) return null;

    const { devices = [] } = await ThermalPrinter.listPairedDevices();
    if (!devices.length) {
        await Swal.fire({
            icon: 'info',
            title: 'Printer Bluetooth Belum Dipasangkan',
            text: 'Buka Pengaturan Bluetooth di HP Anda, pasangkan (Pair) printer thermal 58mm/80mm terlebih dahulu (PIN biasanya 0000 atau 1234), lalu coba lagi.',
            confirmButtonText: 'Oke',
        });
        return null;
    }

    const inputOptions = {};
    devices.forEach((d) => {
        inputOptions[d.address] = `${d.name} (${d.address})`;
    });

    const saved = getSavedAndroidPrinter();
    const { value: selectedAddress } = await Swal.fire({
        title: 'Pilih Printer Thermal Bluetooth',
        input: 'select',
        inputOptions,
        inputValue: saved?.address || devices[0].address,
        inputPlaceholder: 'Pilih printer...',
        showCancelButton: true,
        confirmButtonText: 'Gunakan Printer Ini',
        cancelButtonText: 'Batal',
    });

    if (!selectedAddress) return null;
    const chosen = devices.find((d) => d.address === selectedAddress) || {
        name: 'Printer Bluetooth',
        address: selectedAddress,
    };
    saveAndroidPrinter(chosen);
    return chosen;
}

export async function printViaAndroidBluetooth(data, options = {}) {
    if (!isNativeCapacitor()) return false;

    const { forceSelect = false, feedLines = 3, cut = true } = options;

    try {
        let printer = forceSelect ? null : getSavedAndroidPrinter();
        if (!printer) {
            printer = await pickAndroidBluetoothPrinter();
            if (!printer) return false;
        }

        Swal.fire({
            title: 'Mencetak Struk...',
            text: `Mengirim ke ${printer.name} (${printer.address})`,
            allowOutsideClick: false,
            didOpen: () => Swal.showLoading(),
        });

        const payload =
            data instanceof Uint8Array
                ? { address: printer.address, bytesBase64: uint8ArrayToBase64(data) }
                : { address: printer.address, text: String(data || ''), feedLines, cut };

        await ThermalPrinter.printEscPos(payload);
        Swal.close();
        Swal.fire({
            icon: 'success',
            title: 'Berhasil Dicetak',
            text: `Struk terkirim ke ${printer.name}`,
            timer: 2000,
            showConfirmButton: false,
        });
        return true;
    } catch (err) {
        Swal.close();
        const message = err?.message || 'Gagal menghubungkan ke printer Bluetooth.';
        const result = await Swal.fire({
            icon: 'error',
            title: 'Gagal Cetak Bluetooth',
            text: `${message} Pastikan printer menyala dan sudah terhubung (Paired).`,
            showCancelButton: true,
            confirmButtonText: 'Ganti Printer',
            cancelButtonText: 'Tutup',
        });
        if (result.isConfirmed) {
            clearSavedAndroidPrinter();
            return printViaAndroidBluetooth(data, { ...options, forceSelect: true });
        }
        return false;
    }
}

export async function printCurrentViewAndroid(jobName) {
    if (!isNativeCapacitor()) return false;
    try {
        await ThermalPrinter.printWebView({
            jobName: jobName || document.title || 'POS Abadi Jaya',
        });
        return true;
    } catch (err) {
        Swal.fire({
            icon: 'error',
            title: 'Gagal Membuka Dialog Cetak',
            text: err?.message || 'Layanan cetak Android tidak tersedia.',
        });
        return false;
    }
}

export async function sharePdfAndroid(base64, filename = 'dokumen-pos.pdf', title = 'Bagikan Dokumen PDF') {
    if (!isNativeCapacitor()) return false;
    try {
        await ThermalPrinter.sharePdf({ base64, filename, title });
        return true;
    } catch (err) {
        Swal.fire({
            icon: 'error',
            title: 'Gagal Membagikan PDF',
            text: err?.message || 'Tidak dapat membagikan dokumen PDF.',
        });
        return false;
    }
}

let polyfillInstalled = false;

export function installAndroidPrintPolyfill() {
    if (polyfillInstalled || typeof window === 'undefined' || !isNativeCapacitor()) {
        return;
    }
    polyfillInstalled = true;
    window.print = () => {
        printCurrentViewAndroid(document.title || 'POS Abadi Jaya');
    };
}

export default ThermalPrinter;
