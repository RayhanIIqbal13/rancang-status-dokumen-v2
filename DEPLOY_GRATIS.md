# Panduan Hosting Online 100% Gratis ($0 / Rp 0) — SIM-Keuangan FSTI ITK (v2)

Folder **`rancang-status-dokumen-v2`** ini adalah **Versi 2 (Cloud-Ready)** dari aplikasi **SIM-Keuangan / SAK FSTI ITK** yang sudah disiapkan khusus agar bisa langsung di-hosting online secara **100% gratis tanpa kartu kredit**, tanpa mengubah folder v1 (`rancang-status-dokumen`).

---

## 1. Pilihan Platform Hosting 100% Gratis (Tanpa Kartu Kredit)

| Opsi | Platform Hosting | Database Gratis | Biaya | Kelebihan | Catatan |
| :--- | :--- | :--- | :---: | :--- | :--- |
| **Opsi 1 (Rekomendasi)** | **Render.com Free** (Docker / `render.yaml`) | **SQLite** (0-setup) atau **Neon.tech PostgreSQL** (permanen) | **Rp 0** | 1-klik deploy dari GitHub via `render.yaml`, region **Singapore** (cepat dari Indonesia), HTTPS otomatis, support full Laravel + Nginx + PHP 8.3 | Free tier *sleep* setelah 15 menit tidak diakses (*cold start* ±30–50 detik; bisa dicegah saat presentasi pakai ping `/up`) |
| **Opsi 2 (RAM Besar)** | **Hugging Face Spaces** (Docker SDK) | **SQLite** atau **Neon.tech PostgreSQL** | **Rp 0** | Spesifikasi gratis sangat besar (**2 vCPU, 16 GB RAM**), tanpa kartu kredit, langsung pakai `Dockerfile` yang sama | URL berformat `*.hf.space`; *sleep* jika 48 jam tidak ada trafik |
| **Opsi 3 (Tanpa Sleep)** | **Vercel Free** (`vercel.json`) | **Neon.tech PostgreSQL** / **TiDB Cloud MySQL** | **Rp 0** | Serverless super cepat tanpa *cold start* 30 detik | Filesystem serverless read-only (`/tmp` sementara), sehingga upload berkas PDF baru tidak persisten — lebih cocok untuk demo cepat; untuk upload file penuh pilih **Opsi 1** atau **Opsi 2** |

---

## 2. Opsi 1 (Rekomendasi): Deploy Gratis ke Render.com dalam 5 Menit

### Langkah 1 — Upload Folder v2 ke Repository GitHub Baru

1. Buat repository baru (boleh **Public** atau **Private**) di [GitHub](https://github.com/new), misalnya: `sim-keuangan-fsti-v2` (kosongkan centang README/`.gitignore`).
2. Buka PowerShell di folder `d:\Capstone\rancang-status-dokumen-v2`, lalu jalankan:

```powershell
cd d:\Capstone\rancang-status-dokumen-v2
git init
git add .
git commit -m "feat: SIM-Keuangan FSTI ITK v2 siap hosting gratis"
git branch -M main
git remote add origin https://github.com/USERNAME_ANDA/sim-keuangan-fsti-v2.git
git push -u origin main
```

> **Tenang:** `.gitignore` sudah otomatis mengecualikan `vendor/`, `node_modules/`, `public/build/`, `.env`, dan file `database.sqlite` lokal sehingga ukuran push sangat ringan (~10 MB).

---

### Langkah 2 — Deploy 1-Klik di Render.com (Tanpa Kartu Kredit)

1. Daftar / login di [https://dashboard.render.com](https://dashboard.render.com) menggunakan akun **GitHub** (tidak perlu kartu kredit).
2. Klik tombol **New +** di pojok kanan atas → pilih **Blueprint**.
3. Pilih repository **`sim-keuangan-fsti-v2`** yang baru saja di-push.
4. Render otomatis membaca file **`render.yaml`** di repo ini (region **Singapore**, plan **Free**, Docker build, health check `/up`, auto-migrate, dan auto-seed akun demo).
5. Klik **Apply** lalu tunggu proses *build Docker* selesai (±3–6 menit pada deploy pertama).
6. Setelah status menjadi **Live**, klik URL aplikasi Anda (misalnya `https://sim-keuangan-fsti-itk.onrender.com`).

**Selesai!** Dengan default SQLite, aplikasi **langsung bisa dibuka dan dicoba seluruh fiturnya tanpa setting database apa pun**.

---

### Langkah 3 (Disarankan) — Pasang Database Permanen 100% Gratis (Neon.tech)

> Pada mode default SQLite di Render Free, disk container bersifat sementara (*ephemeral*), artinya setiap container *sleep* / redeploy, database kembali ke data demo awal. Agar **semua data pengajuan & revisi tersimpan permanen selamanya secara gratis**, hubungkan ke **Neon.tech PostgreSQL** (gratis 0.5 GB, tanpa kartu kredit):

1. Buka [https://neon.tech](https://neon.tech) → daftar/login pakai **GitHub**.
2. Klik **Create Project**:
   - **Project name:** `sim-keuangan-fsti`
   - **Region:** pilih **Asia Pacific (Singapore) `aws-ap-southeast-1`** (paling dekat dengan Render Singapore).
3. Salin **Connection String** PostgreSQL (contoh format):
   ```text
   postgresql://neondb_owner:xxxx@ep-xxxx.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
   ```
4. Buka **Render Dashboard** → pilih service `sim-keuangan-fsti-itk` → menu **Environment** → klik **Add Environment Variable**:
   - **Key:** `DB_URL`
   - **Value:** *(paste Connection String dari Neon)*
   - *(Opsional, sudah otomatis dideteksi oleh `docker/entrypoint.sh`)* Ubah `DB_CONNECTION` menjadi `pgsql` dan tambah `DB_SSLMODE` = `require`.
5. *(Opsional)* Tambahkan juga variabel `APP_URL` berisi URL Render Anda (contoh: `https://sim-keuangan-fsti-itk.onrender.com`).
6. Klik **Save Changes** → Render otomatis *redeploy*, menjalankan `php artisan migrate --force`, dan mengisi data awal (SBM + akun demo) sekali saja ke Neon PostgreSQL!

---

### Langkah 4 (Tips Sidang / Presentasi) — Cegah Render Free Tidur Saat Demo

Render Free menidurkan container jika tidak ada akses selama 15 menit. Saat hari presentasi/sidang, supaya aplikasi selalu *standby* responsif (<1 detik):

1. Daftar gratis di [https://cron-job.org](https://cron-job.org) (tanpa kartu kredit).
2. Buat Cronjob baru:
   - **URL:** `https://nama-app-anda.onrender.com/up`
   - **Schedule:** setiap **10 menit** (`*/10 * * * *`).
3. Simpan — endpoint `/up` bawaan Laravel 12 akan menjaga aplikasi tetap terjaga selama jadwal aktif!

---

## 3. Opsi 2: Deploy Gratis ke Hugging Face Spaces (2 vCPU + 16 GB RAM)

Cocok jika ingin spesifikasi server gratis yang jauh lebih lega tanpa kartu kredit:

1. Daftar/login di [https://huggingface.co](https://huggingface.co).
2. Klik **New Space** → isi nama (misal `sim-keuangan-fsti-itk`) → pilih SDK **Docker** (template *Blank*) → pilih hardware **CPU basic (Free — 2 vCPU, 16 GB RAM)** → **Create Space**.
3. Di menu **Settings** Space → **Variables and secrets**, tambahkan:
   - `APP_ENV` = `production`
   - `APP_DEBUG` = `false`
   - `FORCE_HTTPS` = `true`
   - `PORT` = `7860`
   - `APP_KEY` = *(generate via `php artisan key:generate --show` atau isi string acak minimal 32 karakter — otomatis dinormalisasi oleh `entrypoint.sh`)*
   - *(Opsional DB Permanen)* `DB_URL` = *(Connection String dari Neon.tech)*
4. Tambahkan header YAML ini di paling atas `README.md` pada repo Space (khusus Hugging Face Spaces):
   ```yaml
   ---
   title: SIM-Keuangan FSTI ITK
   sdk: docker
   app_port: 7860
   ---
   ```
5. Push kode `rancang-status-dokumen-v2` ke remote git Hugging Face Space Anda → Space otomatis build dan live di `https://USERNAME-sim-keuangan-fsti-itk.hf.space`.

---

## 4. Opsi 3: Deploy Gratis ke Vercel (`vercel.json`)

File `vercel.json` dan `api/index.php` sudah disiapkan di folder v2 ini:

1. Siapkan database permanen gratis di **Neon.tech** (`DB_URL`) atau **TiDB Cloud** (`DB_URL`), lalu jalankan migrasi & seed dari laptop sekali saja:
   - Isi `DB_CONNECTION=pgsql` dan `DB_URL=...` di `.env` lokal sementara, lalu jalankan `php artisan migrate --force` dan `php artisan db:seed --force`.
2. Buka [https://vercel.com](https://vercel.com) → **Add New Project** → import repo GitHub `sim-keuangan-fsti-v2`.
3. Di **Environment Variables** Vercel, tambahkan:
   - `APP_KEY` = *(hasil `php artisan key:generate --show`)*
   - `APP_URL` = `https://nama-proyek.vercel.app`
   - `DB_CONNECTION` = `pgsql`
   - `DB_URL` = *(Connection String Neon.tech)*
   - `DB_SSLMODE` = `require`
4. Klik **Deploy**.

---

## 5. Akun Demo Otomatis (Terisi Saat Deploy Pertama)

Jika database masih kosong (`users = 0`) dan `AUTO_SEED_DEMO=true`, sistem otomatis membuat data Standar Biaya Masukan (SBM), contoh dokumen 9 tahap, serta akun berikut (semua password: **`password`**):

| Peran (Role) | Nama Akun | Email Login | Password |
| :--- | :--- | :--- | :--- |
| **Pengusul (Mahasiswa)** | Raihan Iqbal (SI) | `10231080@student.itk.ac.id` | `password` |
| **Pengusul (Dosen)** | Dr. Eng. Siti Nurhaliza, S.T., M.T. | `dosen.fsti@itk.ac.id` | `password` |
| **Staf Keuangan (Tendik)** | Dwitami, S.E. | `tendik@itk.ac.id` | `password` |
| **Pimpinan (Wadek II / Dekan)** | Prof. Dr. Ir. Dekan FSTI ITK | `pimpinan@itk.ac.id` | `password` |
| **Administrator Sistem** | Administrator Sistem SAK ITK | `admin@itk.ac.id` | `password` |

> **Catatan Keamanan:** Jika aplikasi akan dipakai operasional nyata (bukan demo), ubah password seluruh akun lewat menu **Manajemen Pengguna** dan set `AUTO_SEED_DEMO=false`.

---

## 6. Menjalankan v2 Secara Lokal di Laptop (Tanpa XAMPP / MySQL)

Versi 2 ini secara default memakai **SQLite**, jadi bisa langsung jalan lokal tanpa menyalakan XAMPP:

```powershell
cd d:\Capstone\rancang-status-dokumen-v2
Copy-Item .env.example .env
php artisan key:generate
New-Item -ItemType File -Path database\database.sqlite -Force
php artisan migrate:fresh --seed
php artisan serve
```

Buka `http://127.0.0.1:8000` (aset produksi sudah ter-build di `public/build`; atau jalankan `npm run dev` jika sedang mengubah tampilan React).

---

## 7. Ringkasan Peningkatan Versi 2 dibanding Versi 1

1. **Siap Cloud & Reverse Proxy HTTPS:** `trustProxies(at: '*')` + `URL::forceScheme('https')` + normalisasi otomatis `APP_KEY` + `clear_env = no` di PHP-FPM agar tidak pernah terjadi error CSRF 419, Mixed Content, atau Cipher Key 500 di Render/HF/Vercel.
2. **Portabel Multi-Database (SQLite / PostgreSQL / MySQL):** Otomatis membaca `DB_URL` / `DATABASE_URL` + `DB_SSLMODE` sehingga pindah dari SQLite ke Neon PostgreSQL atau TiDB MySQL cukup 1 variabel.
3. **Docker Multi-Stage Produksi Ringan:** Composer + Node 22 (Debian slim glibc) + PHP 8.3-FPM Alpine + Nginx + Supervisor + OPcache + auto-migrate & idempotent auto-seed.
4. **Perbaikan Integritas Alur Status 9 Tahap:**
   - Mencegah `reviewPimpinan` menimpa dokumen yang sudah `Ditolak` atau belum berstatus `Menunggu SK`.
   - Menghitung status `Diteruskan ke PPK` pada statistik kartu SPJ & SAKTI.
   - Mencegah Pengusul menghapus dokumen yang sudah disetujui Pimpinan saat revisi SPJ.
   - Mengunci tambah/hapus bukti SPJ (backend & UI) setelah berkas diteruskan ke PPK / SAKTI / Dana Cair / Ditolak.
   - Mengunci pencatatan realisasi pencairan dana sebelum tahap SAKTI/Dana Cair atau pada dokumen `Ditolak`.
   - Menyelaraskan tombol demo login (`10231080@student.itk.ac.id` & `Dwitami, S.E.`) dan label alur `"9 Tahap"`.
5. **Terverifikasi:** `npm run build` sukses bersih dan seluruh **101 tes otomatis (546 assertions)** lulus 100%.
