package com.abadijaya.pos;

import android.Manifest;
import android.annotation.SuppressLint;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothSocket;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.print.PrintAttributes;
import android.print.PrintDocumentAdapter;
import android.print.PrintManager;
import android.util.Base64;
import android.webkit.WebView;

import androidx.core.content.FileProvider;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.Set;
import java.util.UUID;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

@CapacitorPlugin(
    name = "ThermalPrinter",
    permissions = {
        @Permission(
            alias = "bluetooth",
            strings = {
                Manifest.permission.BLUETOOTH_CONNECT,
                Manifest.permission.BLUETOOTH_SCAN
            }
        )
    }
)
public class ThermalPrinterPlugin extends Plugin {

    private static final UUID SPP_UUID = UUID.fromString("00001101-0000-1000-8000-00805F9B34FB");
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    private BluetoothAdapter getBluetoothAdapter() {
        BluetoothManager manager = (BluetoothManager) getContext().getSystemService(Context.BLUETOOTH_SERVICE);
        return manager != null ? manager.getAdapter() : BluetoothAdapter.getDefaultAdapter();
    }

    private boolean hasBluetoothPermission() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.S) {
            return true;
        }
        return getPermissionState("bluetooth") == PermissionState.GRANTED;
    }

    @PluginMethod
    public void getBluetoothStatus(PluginCall call) {
        BluetoothAdapter adapter = getBluetoothAdapter();
        JSObject result = new JSObject();
        result.put("supported", adapter != null);
        result.put("enabled", adapter != null && adapter.isEnabled());
        result.put("permissionGranted", hasBluetoothPermission());
        call.resolve(result);
    }

    @PluginMethod
    public void requestBluetoothPermissions(PluginCall call) {
        if (hasBluetoothPermission()) {
            JSObject result = new JSObject();
            result.put("granted", true);
            call.resolve(result);
            return;
        }
        requestPermissionForAlias("bluetooth", call, "bluetoothPermsCallback");
    }

    @PermissionCallback
    private void bluetoothPermsCallback(PluginCall call) {
        JSObject result = new JSObject();
        result.put("granted", hasBluetoothPermission());
        call.resolve(result);
    }

    @SuppressLint("MissingPermission")
    @PluginMethod
    public void listPairedDevices(PluginCall call) {
        BluetoothAdapter adapter = getBluetoothAdapter();
        if (adapter == null) {
            call.reject("Perangkat ini tidak mendukung Bluetooth.");
            return;
        }
        if (!hasBluetoothPermission()) {
            requestPermissionForAlias("bluetooth", call, "listPairedAfterPerms");
            return;
        }
        if (!adapter.isEnabled()) {
            call.reject("Bluetooth belum aktif. Aktifkan Bluetooth terlebih dahulu.");
            return;
        }

        resolvePairedDevices(call, adapter);
    }

    @SuppressLint("MissingPermission")
    @PermissionCallback
    private void listPairedAfterPerms(PluginCall call) {
        if (!hasBluetoothPermission()) {
            call.reject("Izin Bluetooth ditolak. Izinkan akses Perangkat Terdekat di pengaturan aplikasi.");
            return;
        }
        BluetoothAdapter adapter = getBluetoothAdapter();
        if (adapter == null || !adapter.isEnabled()) {
            call.reject("Bluetooth belum aktif. Aktifkan Bluetooth terlebih dahulu.");
            return;
        }
        resolvePairedDevices(call, adapter);
    }

    @SuppressLint("MissingPermission")
    private void resolvePairedDevices(PluginCall call, BluetoothAdapter adapter) {
        JSArray devices = new JSArray();
        Set<BluetoothDevice> bonded = adapter.getBondedDevices();
        if (bonded != null) {
            for (BluetoothDevice dev : bonded) {
                JSObject item = new JSObject();
                item.put("name", dev.getName() != null ? dev.getName() : "Perangkat Bluetooth");
                item.put("address", dev.getAddress());
                devices.put(item);
            }
        }
        JSObject result = new JSObject();
        result.put("devices", devices);
        call.resolve(result);
    }

    @SuppressLint("MissingPermission")
    @PluginMethod
    public void printEscPos(PluginCall call) {
        String address = call.getString("address", "").trim();
        String bytesBase64 = call.getString("bytesBase64", "");
        String text = call.getString("text", "");
        int feedLines = call.getInt("feedLines", 3);
        boolean cut = Boolean.TRUE.equals(call.getBoolean("cut", true));

        if (address.isEmpty()) {
            call.reject("Alamat MAC printer Bluetooth wajib diisi.");
            return;
        }

        BluetoothAdapter adapter = getBluetoothAdapter();
        if (adapter == null) {
            call.reject("Perangkat ini tidak mendukung Bluetooth.");
            return;
        }
        if (!hasBluetoothPermission()) {
            call.reject("Izin Bluetooth belum diberikan.");
            return;
        }
        if (!adapter.isEnabled()) {
            call.reject("Bluetooth belum aktif. Aktifkan Bluetooth terlebih dahulu.");
            return;
        }

        byte[] payload;
        try {
            if (bytesBase64 != null && !bytesBase64.isEmpty()) {
                payload = Base64.decode(bytesBase64, Base64.DEFAULT);
            } else {
                ByteArrayOutputStream out = new ByteArrayOutputStream();
                // ESC @ (Initialize printer)
                out.write(new byte[] { 0x1B, 0x40 });
                if (text != null && !text.isEmpty()) {
                    out.write(text.getBytes(StandardCharsets.UTF_8));
                }
                for (int i = 0; i < Math.max(0, feedLines); i++) {
                    out.write('\n');
                }
                if (cut) {
                    // GS V 66 0 (Partial cut if supported by thermal printer)
                    out.write(new byte[] { 0x1D, 0x56, 0x42, 0x00 });
                }
                payload = out.toByteArray();
            }
        } catch (Exception ex) {
            call.reject("Gagal menyiapkan data cetak: " + ex.getMessage());
            return;
        }

        executor.execute(() -> {
            BluetoothSocket socket = null;
            try {
                if (adapter.isDiscovering()) {
                    adapter.cancelDiscovery();
                }
                BluetoothDevice device = adapter.getRemoteDevice(address);
                try {
                    socket = device.createRfcommSocketToServiceRecord(SPP_UUID);
                    socket.connect();
                } catch (IOException primaryEx) {
                    // Fallback to insecure RFCOMM socket for generic Chinese thermal printers (RPP02, Eppos, Panda, VSC)
                    if (socket != null) {
                        try {
                            socket.close();
                        } catch (IOException ignored) {}
                    }
                    socket = device.createInsecureRfcommSocketToServiceRecord(SPP_UUID);
                    socket.connect();
                }

                OutputStream outputStream = socket.getOutputStream();
                int chunkSize = 512;
                for (int offset = 0; offset < payload.length; offset += chunkSize) {
                    int length = Math.min(chunkSize, payload.length - offset);
                    outputStream.write(payload, offset, length);
                    outputStream.flush();
                    Thread.sleep(15);
                }
                Thread.sleep(150);

                JSObject result = new JSObject();
                result.put("printed", true);
                result.put("address", address);
                result.put("bytes", payload.length);
                call.resolve(result);
            } catch (Exception ex) {
                call.reject("Gagal mencetak ke printer (" + address + "): " + ex.getMessage());
            } finally {
                if (socket != null) {
                    try {
                        socket.close();
                    } catch (IOException ignored) {}
                }
            }
        });
    }

    @PluginMethod
    public void printWebView(PluginCall call) {
        String jobName = call.getString("jobName", "POS Abadi Jaya - Dokumen");
        getActivity().runOnUiThread(() -> {
            try {
                WebView webView = getBridge().getWebView();
                PrintManager printManager = (PrintManager) getActivity().getSystemService(Context.PRINT_SERVICE);
                if (printManager == null || webView == null) {
                    call.reject("Layanan cetak Android tidak tersedia.");
                    return;
                }
                PrintDocumentAdapter adapter = webView.createPrintDocumentAdapter(jobName);
                printManager.print(jobName, adapter, new PrintAttributes.Builder().build());
                JSObject result = new JSObject();
                result.put("started", true);
                call.resolve(result);
            } catch (Exception ex) {
                call.reject("Gagal membuka dialog cetak Android: " + ex.getMessage());
            }
        });
    }

    @PluginMethod
    public void sharePdf(PluginCall call) {
        String base64 = call.getString("base64", "");
        String filename = call.getString("filename", "dokumen-pos.pdf");
        String title = call.getString("title", "Bagikan Dokumen PDF");

        if (base64 == null || base64.isEmpty()) {
            call.reject("Data PDF kosong.");
            return;
        }

        String safeName = filename.replaceAll("[^a-zA-Z0-9._-]", "_");
        if (!safeName.toLowerCase().endsWith(".pdf")) {
            safeName += ".pdf";
        }

        final String finalName = safeName;
        executor.execute(() -> {
            try {
                String cleanBase64 = base64.contains(",") ? base64.substring(base64.indexOf(",") + 1) : base64;
                byte[] pdfBytes = Base64.decode(cleanBase64, Base64.DEFAULT);
                File outFile = new File(getContext().getCacheDir(), finalName);
                try (FileOutputStream fos = new FileOutputStream(outFile)) {
                    fos.write(pdfBytes);
                    fos.flush();
                }

                Uri contentUri = FileProvider.getUriForFile(
                    getContext(),
                    getContext().getPackageName() + ".fileprovider",
                    outFile
                );

                Intent shareIntent = new Intent(Intent.ACTION_SEND);
                shareIntent.setType("application/pdf");
                shareIntent.putExtra(Intent.EXTRA_STREAM, contentUri);
                shareIntent.putExtra(Intent.EXTRA_SUBJECT, title);
                shareIntent.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);

                Intent chooser = Intent.createChooser(shareIntent, title);
                chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                getActivity().runOnUiThread(() -> {
                    getContext().startActivity(chooser);
                    JSObject res = new JSObject();
                    res.put("shared", true);
                    res.put("filename", finalName);
                    call.resolve(res);
                });
            } catch (Exception ex) {
                call.reject("Gagal membagikan PDF: " + ex.getMessage());
            }
        });
    }

    @Override
    protected void handleOnDestroy() {
        executor.shutdownNow();
        super.handleOnDestroy();
    }
}
