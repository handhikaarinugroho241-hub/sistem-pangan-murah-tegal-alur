# Sistem Pengelolaan dan Distribusi Pangan Murah Kelurahan Tegal Alur

Aplikasi web terpusat untuk mengelola distribusi pangan murah di **empat RPTRA wilayah Kelurahan Tegal Alur** (Kecamatan Kalideres, Jakarta Barat):
1. **RPTRA Alur Anggrek** (RW 001 – RW 004)
2. **RPTRA Alur Dahlia** (RW 005 – RW 008)
3. **RPTRA Alur Flamboyan** (RW 009 – RW 012)
4. **RPTRA Alur Kemuning** (RW 013 – RW 016)

## Fitur Utama
- **Multi-Role RBAC & Pemisahan Halaman**:
  - **Super Admin / Developer (`Alvi`)** (`/developer`): Kontrol penuh sistem, pemetaan RW binaan, manajemen akun pengelola, verifikasi pembayaran langganan 6 bulan per RPTRA, audit log permanen, dan konfigurasi keamanan.
  - **Admin Utama (`Dhika`)** (`/admin-utama`): Pemantauan terpusat 4 RPTRA secara real-time, daftar kegiatan, antrean, dan ekspor laporan terpusat (Excel/PDF).
  - **Admin RPTRA** (`/admin-rptra`): Pembuatan kegiatan & kuota komoditas (tanpa harga), verifikasi tiket QR Code, pengelolaan nomor antrean (`MENUNGGU` -> `DIPROSES` -> `SELESAI` / `DIBATALKAN`), laporan RPTRA, dan pengunggahan bukti bayar langganan 6 bulan.
  - **Warga Tegal Alur** (`/warga`): Registrasi mandiri dengan ketentuan wajib **1 KK = 1 NIK**, penentuan RPTRA otomatis berdasarkan RW domisili, pemilihan komoditas, serta penerbitan tiket QR Code & nomor antrean otomatis.

## Panduan Instalasi & Menjalankan Lokal
1. **Ekstrak arsip ZIP** dan masuk ke direktori proyek:
   ```bash
   cd sistem-pangan-murah-tegal-alur
   ```
2. **Salin konfigurasi environment**:
   ```bash
   cp .env.example .env
   ```
   Sesuaikan `DATABASE_URL` dengan PostgreSQL Anda dan isi `JWT_SECRET`.
3. **Instal dependensi**:
   ```bash
   npm install
   ```
4. **Jalankan migrasi database & isi data awal (seed)**:
   ```bash
   npx prisma migrate deploy
   npm run db:seed
   ```
5. **Jalankan server pengembangan**:
   ```bash
   npm run dev
   ```
   Buka `http://localhost:3000` pada browser.

## Deployment ke Vercel
1. Unggah proyek ke repositori GitHub/GitLab Anda.
2. Impor proyek di **Vercel**, lalu tambahkan Environment Variables: `DATABASE_URL` dan `JWT_SECRET`.
3. Perintah build (`npm run build`) sudah dikonfigurasi di `package.json` untuk menjalankan `prisma generate && next build`.
4. Jalankan `npx prisma migrate deploy` dan `npm run db:seed` terhadap database produksi Anda.
