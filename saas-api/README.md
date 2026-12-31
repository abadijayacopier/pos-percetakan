# POS Percetakan SaaS API (Vercel + Neon PostgreSQL)

Backend multi-tenant serverless dengan isolasi **1 Database Neon, beda PostgreSQL Schema per toko (`tenant_<kode_toko>`)**.

## Struktur Isolasi Multi-Tenant
- Schema `public` (Master):
  - `shops` — daftar toko, `shop_code`, `schema_name`, status langganan
  - `super_admins` — akun pengelola platform SaaS
  - `subscription_payments` — riwayat pembayaran langganan
- Schema `tenant_<kode_toko>` (Terisolasi penuh per toko):
  - `users`, `categories`, `products`, `customers`, `transactions`, `transaction_items`, `spk`, `spk_logs`, `settings`
- Setiap request API menggunakan `BEGIN` → `SET LOCAL search_path TO "tenant_xxx", public` → `COMMIT`, sehingga aman terhadap kebocoran data lintas toko di koneksi pooled Neon (PgBouncer).

## Langkah Deploy ke Neon & Vercel

### 1. Siapkan Database di Neon
1. Buat project baru di https://neon.tech
2. Salin **Pooled Connection String** (`postgresql://...neon.tech/neondb?sslmode=require`).
3. Jalankan SQL dari file `src/db/sql/master.sql` di **SQL Editor** Neon (atau jalankan `npm run db:init` di lokal setelah mengisi `.env`).

### 2. Deploy `saas-api/` ke Vercel
1. Import repository GitHub ke Vercel.
2. Pada **Root Directory**, pilih folder `saas-api`.
3. Isi **Environment Variables**:
   - `DATABASE_URL` — connection string pooled dari Neon
   - `JWT_SECRET` — string acak minimal 32 karakter
   - `CORS_ORIGIN` — `*` (agar APK Android dapat mengakses API)
   - Opsional: `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_UPLOAD_PRESET`, `BLOB_READ_WRITE_TOKEN`
4. Klik **Deploy**.
5. Uji endpoint: `https://<nama-project>.vercel.app/api/health`

### 3. Hubungkan dari APK Android
1. Buka APK **POS Percetakan** di HP/Tablet Android.
2. Masuk ke tombol **Atur Server API** di layar Login, lalu masukkan URL Vercel Anda (`https://<nama-project>.vercel.app`).
3. Pilih **Daftar Toko Baru** → sistem otomatis membuat schema PostgreSQL terpisah untuk toko tersebut beserta kategori & contoh produk awal!
