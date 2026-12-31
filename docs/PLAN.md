# 📋 Master Plan: Clean Code & Web Design Guidelines Audit (POS Percetakan)

> **Status:** Menunggu Persetujuan Pengguna (Phase 1: Planning)  
> **Orchestrator:** project-planner  
> **Scope:** Full Application (Fokus Utama: Kasir POS REPOS Modern & Dashboard Admin AeroGlobe)

---

## 🎯 1. Ringkasan Tujuan
Melakukan audit dan pembenahan menyeluruh pada aplikasi POS Percetakan & ATK berdasarkan:
1. **Web Design Guidelines**: Memastikan kepatuhan UI/UX kelas enterprise (hierarki visual, kontras warna, responsivitas modal/tabel, eliminasi warna ungu/violet sesuai Purple Ban, fluid layout).
2. **Clean Code Protocol**: Menghapus kode mati (dead code/unused imports), memecah komponen raksasa (seperti `IntegratedPos.jsx`), memastikan error handling yang aman dan konsisten.
3. **Multi-Agent Verification**: Menjalankan lint runner, security scan, dan quality assurance otomatis.

---

## 👥 2. Matriks Agen Spesialis (Minimum 3 Agen)

| # | Agen | Peran & Tanggung Jawab |
|---|------|------------------------|
| 1 | `frontend-specialist` | Audit Web Design Guidelines, kepatuhan styling Tailwind v4, perbaikan modal/overflow, standardisasi tombol & typography, refactoring komponen UI Kasir. |
| 2 | `clean-code` / `backend-specialist` | Audit kode `IntegratedPos.jsx`, `DashboardPage.jsx`, pembersihan sisa-sisa kode offset printing, standardisasi API response & error handling. |
| 3 | `test-engineer` | Menjalankan checklist audit otomatis (`lint_runner.py`, `security_scan.py`, pemeriksaan build produksi `client/dist`). |

---

## 🔍 3. Rencana Aksi Terinci (Phase 2 Roadmap)

### A. Frontend & Web Design Guidelines (`frontend-specialist`)
- [ ] **Audit Warna & Kontras (Purple Ban Compliance)**:
  - Verifikasi tidak ada class `purple-*` atau `violet-*` di seluruh komponen baru.
  - Standardisasi aksen: Emerald/Teal untuk kasir retail, Sapphire/Sky Blue untuk analitik enterprise dashboard, Amber untuk alert/piutang.
- [ ] **Modal & Viewport Responsiveness**:
  - Memastikan seluruh modal (`PaymentModal`, `PosCalculator`, `PosPendingModal`, `ReceiptModal`) memiliki `max-h-[90vh]` dan tidak pernah terpotong di layar laptop 1366x768 maupun monitor kasir kecil.
- [ ] **Typography & Micro-interactions**:
  - Konsistensi font tabular numbers untuk semua nominal mata uang (Rupiah).
  - Peningkatan feedback visual pada shortcut keyboard (F1–F12).

### B. Clean Code & Modular Refactoring (`clean-code` / `backend-specialist`)
- [ ] **Pembersihan Dead Code**:
  - Hapus import dan fungsi-fungsi konfigurasi lama yang sudah digantikan oleh kasir supermarket modern di `IntegratedPos.jsx`.
  - Pastikan modul offset printing tidak lagi meninggalkan file yatim (orphan files) atau route yang tidak terpakai.
- [ ] **Modularisasi Komponen**:
  - Pisahkan modal pembayaran (`PaymentModal`) dari `IntegratedPos.jsx` menjadi komponen independen agar lebih mudah dirawat dan diuji.

### C. Quality Assurance & Verifikasi (`test-engineer`)
- [ ] Eksekusi verifikasi statis:
  - `python .agent/skills/lint-and-validate/scripts/lint_runner.py .`
  - `python .agent/skills/vulnerability-scanner/scripts/security_scan.py .`
- [ ] Verifikasi build produksi Vite:
  - Jalankan `cd client && npm run build` untuk memastikan output dist bersih dari build errors atau syntax warnings.

---

## 🛑 Konfirmasi Pengguna

Apakah rencana kerja (**docs/PLAN.md**) di atas Anda setujui untuk langsung dieksekusi oleh tim agen spesialis?
- **Ketik "Lanjut" / "Y"**: Untuk memulai eksekusi implementasi dan verifikasi otomatis.
- **Ketik revisi**: Jika ada bagian spesifik yang ingin diubah terlebih dahulu.
