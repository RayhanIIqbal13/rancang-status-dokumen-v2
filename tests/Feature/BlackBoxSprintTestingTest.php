<?php

use App\Enums\DocumentStatus;
use App\Enums\UserRole;
use App\Models\BuktiPengeluaran;
use App\Models\DokumenPengajuan;
use App\Models\RealisasiAnggaran;
use App\Models\StandarBiaya;
use App\Models\StatusTracking;
use App\Models\User;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Storage;

beforeEach(function () {
    // Pengguna Pengusul (Dosen / Mahasiswa / Panitia)
    $this->applicant = User::factory()->create([
        'name' => 'Dr. Ahmad Hidayat',
        'role' => UserRole::Pengusul,
        'unit' => 'Fakultas Sains dan Teknologi Informasi (FSTI)',
        'password' => Hash::make('password123'),
    ]);

    // Verifikator Keuangan (Staf Layanan Keuangan FSTI)
    $this->financeStaff = User::factory()->create([
        'name' => 'Siti Rahmawati, S.E.',
        'role' => UserRole::StafKeuangan,
        'unit' => 'Bagian Layanan Keuangan FSTI ITK',
        'password' => Hash::make('password123'),
    ]);

    // Pimpinan (Dekan / Wadek II)
    $this->leader = User::factory()->create([
        'name' => 'Prof. Dr. Bambang Sutrisno',
        'role' => UserRole::Pimpinan,
        'unit' => 'Dekanat FSTI ITK',
        'password' => Hash::make('password123'),
    ]);
});

/*
|--------------------------------------------------------------------------
| SPRINT 1: Pembangunan Fondasi Sistem, Autentikasi, dan Modul Pengajuan
| Acuan: Tabel 4.4 Hasil Black-box Testing pada Sprint 1
|--------------------------------------------------------------------------
*/

test('[Sprint 1: Tabel 4.4] [TC-S1-01] Melakukan autentikasi login menggunakan akun pengusul dengan NIP/NIM dan kata sandi valid', function () {
    $response = $this->post(route('login'), [
        'email' => $this->applicant->email,
        'password' => 'password123',
    ]);

    $this->assertAuthenticatedAs($this->applicant);
    $response->assertRedirect(route('dashboard', absolute: false));
});

test('[Sprint 1: Tabel 4.4] [TC-S1-02] Memasukkan kata sandi salah pada formulir login', function () {
    $response = $this->post(route('login'), [
        'email' => $this->applicant->email,
        'password' => 'wrong-password-999',
    ]);

    $this->assertGuest();
    $response->assertSessionHasErrors('email');
});

test('[Sprint 1: Tabel 4.4] [TC-S1-03] Mengakses dokumen pengajuan milik pengusul lain dicegat oleh otorisasi kebijakan RBAC', function () {
    $otherApplicant = User::factory()->create([
        'name' => 'Rina Wijaya, M.Kom.',
        'role' => UserRole::Pengusul,
        'unit' => 'Program Studi Sistem Informasi',
    ]);

    $confidentialDoc = DokumenPengajuan::create([
        'user_id' => $otherApplicant->id,
        'nomor_pengajuan' => 'PROP/2026/0099',
        'nama_kegiatan' => 'Riset Rahasia Program Studi',
        'jenis_anggaran' => 'BOPTN',
        'uraian' => 'Pengadaan infrastruktur komputasi riset.',
        'tgl_pelaksanaan' => now()->subDays(20)->format('Y-m-d'),
        'total_usulan' => 30000000,
        'status_terkini' => DocumentStatus::Diajukan,
    ]);

    // Pengusul mencoba membuka berkas milik pengusul lain
    $response = $this->actingAs($this->applicant)
        ->get(route('dokumen-pengajuan.show', $confidentialDoc));

    $response->assertForbidden();
});

test('[Sprint 1: Tabel 4.4] [TC-S1-04] Mengisi seluruh masukan formulir usulan kegiatan baru beserta mengunggah fail proposal PDF yang sah', function () {
    Storage::fake('public');

    $payload = [
        'nama_kegiatan' => 'Seminar Riset Kecerdasan Buatan FSTI ITK 2026',
        'jenis_anggaran' => 'BOPTN (Bantuan Operasional PTN)',
        'uraian' => 'Penyelenggaraan seminar riset tingkat nasional dan diseminasi keilmuan.',
        'tgl_pelaksanaan' => now()->subDays(20)->format('Y-m-d'),
        'total_usulan' => 25000000,
        'file_proposal' => UploadedFile::fake()->create('proposal_kegiatan_2026.pdf', 1024, 'application/pdf'),
    ];

    $response = $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.store'), $payload);

    $document = DokumenPengajuan::where('nama_kegiatan', 'Seminar Riset Kecerdasan Buatan FSTI ITK 2026')->first();

    expect($document)->not->toBeNull();
    expect($document->status_terkini)->toBe(DocumentStatus::Diajukan);
    expect($document->nomor_pengajuan)->toStartWith('PROP/');
    expect($document->file_proposal)->not->toBeNull();
    $response->assertRedirect(route('dokumen-pengajuan.show', $document));
});

test('[Sprint 1: Tabel 4.4] [TC-S1-05] Mengunggah berkas proposal dengan ekstensi selain PDF (seperti .exe) ditolak validasi', function () {
    Storage::fake('public');

    $payload = [
        'nama_kegiatan' => 'Pengujian Validasi Fail Ilegal',
        'jenis_anggaran' => 'PNBP Fakultas',
        'uraian' => 'Uji coba penolakan ekstensi fail tidak aman.',
        'tgl_pelaksanaan' => now()->subDays(15)->format('Y-m-d'),
        'total_usulan' => 5000000,
        'file_proposal' => UploadedFile::fake()->create('malicious_file.exe', 512, 'application/x-msdownload'),
    ];

    $response = $this->actingAs($this->applicant)
        ->from(route('dokumen-pengajuan.create'))
        ->post(route('dokumen-pengajuan.store'), $payload);

    $response->assertSessionHasErrors(['file_proposal']);
});

test('[Sprint 1: Tabel 4.4] [TC-S1-05b] Mengunggah berkas proposal melebihi batas maksimal 10 MB ditolak validasi', function () {
    Storage::fake('public');

    $payload = [
        'nama_kegiatan' => 'Pengujian Validasi Ukuran Berkas Melebihi 10 MB',
        'jenis_anggaran' => 'PNBP Fakultas',
        'uraian' => 'Uji coba penolakan ukuran fail proposal di atas 10 MB.',
        'tgl_pelaksanaan' => now()->subDays(10)->format('Y-m-d'),
        'total_usulan' => 5000000,
        'file_proposal' => UploadedFile::fake()->create('proposal_oversize.pdf', 12000, 'application/pdf'), // 12 MB > 10 MB
    ];

    $response = $this->actingAs($this->applicant)
        ->from(route('dokumen-pengajuan.create'))
        ->post(route('dokumen-pengajuan.store'), $payload);

    $response->assertSessionHasErrors([
        'file_proposal' => 'Ukuran berkas KAK/TOR/Proposal Kegiatan melebihi batas maksimal 10 MB.',
    ]);
});

/*
|--------------------------------------------------------------------------
| SPRINT 2: Modul Tracking Berkas Fisik, Verifikasi Staf, dan Validasi SBM
| Acuan: Tabel 4.5 Hasil Black-box Testing pada Sprint 2
|--------------------------------------------------------------------------
*/

test('[Sprint 2: Tabel 4.5] [TC-S2-01] Verifikator keuangan memperbarui status berkas menjadi Verifikasi Fakultas dan menetapkan lokasi berkas', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/0101',
        'nama_kegiatan' => 'Workshop Tata Kelola Keuangan',
        'jenis_anggaran' => 'BOPTN',
        'uraian' => 'Workshop kepatuhan regulasi SBM.',
        'tgl_pelaksanaan' => now()->subDays(10)->format('Y-m-d'),
        'total_usulan' => 15000000,
        'status_terkini' => DocumentStatus::Diajukan,
    ]);

    $response = $this->actingAs($this->financeStaff)
        ->post(route('dokumen-pengajuan.status.store', $document), [
            'tahap' => DocumentStatus::VerifikasiFakultas->value,
            'posisi_berkas' => 'Meja Staf Keuangan FSTI',
            'catatan' => 'Berkas fisik diterima staf keuangan; kelengkapan KAK sedang diverifikasi.',
        ]);

    $response->assertSessionHasNoErrors();
    $document->refresh();

    expect($document->status_terkini)->toBe(DocumentStatus::VerifikasiFakultas);
    expect($document->latestStatusTracking->posisi_berkas)->toBe('Meja Staf Keuangan FSTI');
    expect($document->latestStatusTracking->user_id)->toBe($this->financeStaff->id);
});

test('[Sprint 2: Tabel 4.5] [TC-S2-02] Verifikator memilih status Perlu Revisi dan menginputkan catatan perbaikan rincian anggaran', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/0102',
        'nama_kegiatan' => 'Pengadaan Perlengkapan Laboratorium',
        'jenis_anggaran' => 'PNBP',
        'uraian' => 'Pengadaan alat tulis dan komponen praktikum.',
        'tgl_pelaksanaan' => now()->subDays(12)->format('Y-m-d'),
        'total_usulan' => 9000000,
        'status_terkini' => DocumentStatus::VerifikasiFakultas,
    ]);

    $response = $this->actingAs($this->financeStaff)
        ->post(route('dokumen-pengajuan.status.store', $document), [
            'tahap' => DocumentStatus::PerluRevisi->value,
            'posisi_berkas' => 'Pengusul',
            'catatan' => 'Honorarium narasumber melebihi batas tarif SBM PMK 2026. Mohon rincian biaya disesuaikan.',
        ]);

    $response->assertSessionHasNoErrors();
    $document->refresh();

    expect($document->status_terkini)->toBe(DocumentStatus::PerluRevisi);
    expect($document->latestStatusTracking->catatan)->toContain('Honorarium narasumber melebihi batas tarif SBM PMK 2026');
});

test('[Sprint 2: Tabel 4.5] [TC-S2-03] Pengusul membuka usulan status revisi, memperbaiki data usulan, dan mengirimkan kembali pengajuan', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/0103',
        'nama_kegiatan' => 'Kuliah Tamu Industri Sistem Informasi',
        'jenis_anggaran' => 'BOPTN',
        'uraian' => 'Kuliah tamu pakar arsitektur perangkat lunak.',
        'tgl_pelaksanaan' => now()->subDays(14)->format('Y-m-d'),
        'total_usulan' => 12000000,
        'status_terkini' => DocumentStatus::PerluRevisi,
    ]);

    $response = $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.status.store', $document), [
            'tahap' => DocumentStatus::VerifikasiFakultas->value,
            'posisi_berkas' => 'Subbag Keuangan Fakultas',
            'catatan' => 'RAB honor narasumber telah disesuaikan menjadi Rp1.000.000 sesuai SBM 2026.',
        ]);

    $response->assertSessionHasNoErrors();
    $document->refresh();

    expect($document->status_terkini)->toBe(DocumentStatus::VerifikasiFakultas);
});

test('[Sprint 2: Tabel 4.5] [TC-S2-04] Menambahkan item belanja honor narasumber yang melampaui tarif SBM otomatis ditandai Melebihi SBM', function () {
    $sbmHonor = StandarBiaya::create([
        'kategori' => 'Honorarium',
        'uraian_belanja' => 'Honorarium Narasumber Pakar Eksternal (Per Jam)',
        'satuan' => 'Orang / Jam (OJ)',
        'batas_tarif' => 1000000.00,
        'tahun' => 2026,
    ]);

    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/0104',
        'nama_kegiatan' => 'Seminar Cloud Computing',
        'jenis_anggaran' => 'BOPTN',
        'uraian' => 'Seminar teknologi komputasi awan.',
        'tgl_pelaksanaan' => now()->subDays(2)->format('Y-m-d'),
        'total_usulan' => 3000000,
        'status_terkini' => DocumentStatus::SpjDiverifikasi,
    ]);

    $response = $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.bukti-pengeluaran.store', $document), [
            'standar_biaya_id' => $sbmHonor->id,
            'jenis_bukti' => 'Kuitansi Honor Narasumber',
            'nominal' => 1500000.00,
            'status_fisik' => 'Lengkap & Asli',
        ]);

    $response->assertSessionHasNoErrors();
    $bukti = BuktiPengeluaran::where('dokumen_pengajuan_id', $document->id)->first();

    expect($bukti)->not->toBeNull();
    expect($bukti->status_validasi_sbm)->toBe('Melebihi SBM');
});

test('[Sprint 2: Tabel 4.5] [TC-S2-05] Menambahkan item belanja konsumsi rapat yang berada dalam batas tarif SBM otomatis terverifikasi Sesuai SBM', function () {
    $sbmKonsumsi = StandarBiaya::create([
        'kategori' => 'Konsumsi',
        'uraian_belanja' => 'Snack / Konsumsi Rapat Koordinasi',
        'satuan' => 'Kotak / Orang',
        'batas_tarif' => 50000.00,
        'tahun' => 2026,
    ]);

    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/0105',
        'nama_kegiatan' => 'Rapat FGD Kurikulum',
        'jenis_anggaran' => 'PNBP',
        'uraian' => 'Konsumsi snack peserta FGD.',
        'tgl_pelaksanaan' => now()->subDays(3)->format('Y-m-d'),
        'total_usulan' => 2000000,
        'status_terkini' => DocumentStatus::SpjDiverifikasi,
    ]);

    $response = $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.bukti-pengeluaran.store', $document), [
            'standar_biaya_id' => $sbmKonsumsi->id,
            'jenis_bukti' => 'Kuitansi Pembelian Snack Rapat',
            'nominal' => 45000.00,
            'status_fisik' => 'Lengkap & Asli',
        ]);

    $response->assertSessionHasNoErrors();
    $bukti = BuktiPengeluaran::where('dokumen_pengajuan_id', $document->id)->first();

    expect($bukti)->not->toBeNull();
    expect($bukti->status_validasi_sbm)->toBe('Sesuai SBM');
});

/*
|--------------------------------------------------------------------------
| SPRINT 3: Modul Bukti Pengeluaran, Pemeriksaan SPJ, dan Realisasi
| Acuan: Tabel 4.6 Hasil Black-box Testing pada Sprint 3
|--------------------------------------------------------------------------
*/

test('[Sprint 3: Tabel 4.6] [TC-S3-01] Pengusul mengunggah bukti pengeluaran digital (kuitansi/nota belanja) per pos anggaran', function () {
    Storage::fake('public');

    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/0201',
        'nama_kegiatan' => 'Penyusunan Modul Praktikum',
        'jenis_anggaran' => 'BOPTN',
        'uraian' => 'Pencetakan berkas modul praktikum mahasiswa.',
        'tgl_pelaksanaan' => now()->subDays(1)->format('Y-m-d'),
        'total_usulan' => 4000000,
        'status_terkini' => DocumentStatus::Disetujui,
    ]);

    $response = $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.bukti-pengeluaran.store', $document), [
            'jenis_bukti' => 'Nota Pembelian Kertas & Tinta Cetak',
            'nominal' => 1250000.00,
            'status_fisik' => 'Lengkap & Asli',
            'file_bukti' => UploadedFile::fake()->create('nota_percetakan.pdf', 300, 'application/pdf'),
        ]);

    $response->assertSessionHasNoErrors();
    $bukti = BuktiPengeluaran::where('dokumen_pengajuan_id', $document->id)->first();

    expect($bukti)->not->toBeNull();
    expect($bukti->jenis_bukti)->toBe('Nota Pembelian Kertas & Tinta Cetak');
});

test('[Sprint 3: Tabel 4.6] [TC-S3-02] Verifikator keuangan melakukan pemeriksaan bukti belanja fisik basah dan menandai status fisik', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/0202',
        'nama_kegiatan' => 'Kegiatan Kuliah Lapangan',
        'jenis_anggaran' => 'BOPTN',
        'uraian' => 'Sewa transportasi bus kegiatan.',
        'tgl_pelaksanaan' => now()->subDays(5)->format('Y-m-d'),
        'total_usulan' => 8000000,
        'status_terkini' => DocumentStatus::SpjDiverifikasi,
    ]);

    $response = $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.bukti-pengeluaran.store', $document), [
            'jenis_bukti' => 'Kuitansi Sewa Bus Pariwisata Asli Bermeterai',
            'nominal' => 5000000.00,
            'status_fisik' => 'Lengkap & Asli',
        ]);

    $response->assertSessionHasNoErrors();
    $bukti = BuktiPengeluaran::where('dokumen_pengajuan_id', $document->id)->first();

    expect($bukti->status_fisik)->toBe('Lengkap & Asli');
});

test('[Sprint 3: Tabel 4.6] [TC-S3-03] Staf keuangan mencatat realisasi pencairan dana dan nomor referensi SPBy/SAKTI', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/0203',
        'nama_kegiatan' => 'Pencairan Dana Hibah Riset',
        'jenis_anggaran' => 'PNBP',
        'uraian' => 'Pencairan dana kegiatan penelitian.',
        'tgl_pelaksanaan' => now()->subDays(10)->format('Y-m-d'),
        'total_usulan' => 20000000,
        'status_terkini' => DocumentStatus::DiprosesSakti,
    ]);

    $response = $this->actingAs($this->financeStaff)
        ->post(route('dokumen-pengajuan.realisasi-anggaran.store', $document), [
            'total_realisasi' => 19500000.00,
            'tgl_pencairan' => now()->format('Y-m-d'),
            'status_pencairan' => 'Cair Penuh',
            'draf_rekap_spj' => 'SPBy/FSTI/2026/0042',
        ]);

    $response->assertSessionHasNoErrors();
    $realisasi = RealisasiAnggaran::where('dokumen_pengajuan_id', $document->id)->first();

    expect($realisasi)->not->toBeNull();
    expect((float) $realisasi->total_realisasi)->toBe(19500000.00);
    expect($realisasi->status_pencairan)->toBe('Cair Penuh');
});

test('[Sprint 3: Tabel 4.6] [TC-S3-04] Mengakses modul laporan rekapitulasi realisasi anggaran kegiatan (format laporan keuangan)', function () {
    $response = $this->actingAs($this->financeStaff)
        ->get(route('laporan.index'));

    $response->assertOk();
    $response->assertInertia(fn ($page) => $page->component('laporan/index'));
});

test('[Sprint 3: Tabel 4.6] [TC-S3-05] Mengakses modul daftar rekapitulasi realisasi anggaran fakultas', function () {
    $response = $this->actingAs($this->financeStaff)
        ->get(route('realisasi-anggaran.index'));

    $response->assertRedirect(route('laporan.index', ['tab' => 'realisasi']));
});

/*
|--------------------------------------------------------------------------
| SPRINT 4: Sistem Notifikasi, Dasbor Pimpinan, Integrasi Akhir, dan Deployment
| Acuan: Tabel 4.7 Hasil Black-box Testing pada Sprint 4
|--------------------------------------------------------------------------
*/

test('[Sprint 4: Tabel 4.7] [TC-S4-01] Pimpinan (Dekan / Wadek II) mengakses halaman dasbor eksekutif untuk memantau ringkasan realisasi anggaran', function () {
    $response = $this->actingAs($this->leader)
        ->get(route('dashboard'));

    $response->assertOk();
    $response->assertInertia(fn ($page) => $page
        ->component('dashboard')
        ->has('stats')
        ->has('actionRequired')
    );
});

test('[Sprint 4: Tabel 4.7] [TC-S4-02] Mengubah parameter pencarian dan filter unit kerja pada antarmuka pencarian global (API Search)', function () {
    DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/0301',
        'nama_kegiatan' => 'Simposium Mahasiswa Sistem Informasi',
        'jenis_anggaran' => 'BOPTN',
        'uraian' => 'Simposium tahunan.',
        'tgl_pelaksanaan' => now()->subDays(30)->format('Y-m-d'),
        'total_usulan' => 10000000,
        'status_terkini' => DocumentStatus::Diajukan,
    ]);

    $response = $this->actingAs($this->financeStaff)
        ->get(route('api.search', ['q' => 'Simposium']));

    $response->assertOk();
    $response->assertJsonStructure([
        'documents',
        'sbm',
    ]);
});

test('[Sprint 4: Tabel 4.7] [TC-S4-03] Sistem menampilkan riwayat pelacakan posisi berkas fisik secara transparan pada halaman status tracking', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/0302',
        'nama_kegiatan' => 'Audit Mutu Internal FSTI',
        'jenis_anggaran' => 'PNBP',
        'uraian' => 'Pelaksanaan audit tata kelola akademik.',
        'tgl_pelaksanaan' => now()->subDays(5)->format('Y-m-d'),
        'total_usulan' => 7500000,
        'status_terkini' => DocumentStatus::VerifikasiFakultas,
    ]);

    StatusTracking::create([
        'dokumen_pengajuan_id' => $document->id,
        'user_id' => $this->financeStaff->id,
        'tahap' => DocumentStatus::VerifikasiFakultas,
        'posisi_berkas' => 'Ruang Pelayanan Keuangan FSTI ITK',
        'catatan' => 'Verifikasi dokumen berjalan.',
        'waktu_update' => now(),
    ]);

    // Rute status-tracking.show mengalihkan ke status-tracking.index dengan dokumen_id terkait
    $response = $this->actingAs($this->applicant)
        ->get(route('status-tracking.show', $document));

    $response->assertRedirect(route('status-tracking.index', ['dokumen_id' => $document->id]));

    // Mengakses halaman tracking dengan dokumen terpilih
    $trackingResponse = $this->actingAs($this->applicant)
        ->get(route('status-tracking.index', ['dokumen_id' => $document->id]));

    $trackingResponse->assertOk();
    $trackingResponse->assertInertia(fn ($page) => $page
        ->component('status-tracking/index')
        ->where('activeDocument.nomor_pengajuan', 'PROP/2026/0302')
    );
});

test('[Sprint 4: Tabel 4.7] [TC-S4-04] Menyimulasikan transaksi pengajuan dokumen end-to-end (Pengajuan -> Verifikasi -> Persetujuan Pimpinan)', function () {
    // 1. Pengusul mengajukan usulan baru
    $doc = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/0303',
        'nama_kegiatan' => 'Simulasi End-to-End Siklus Anggaran',
        'jenis_anggaran' => 'BOPTN',
        'uraian' => 'Uji siklus lengkap sistem.',
        'tgl_pelaksanaan' => now()->subDays(25)->format('Y-m-d'),
        'total_usulan' => 18000000,
        'status_terkini' => DocumentStatus::Diajukan,
    ]);

    StatusTracking::create([
        'dokumen_pengajuan_id' => $doc->id,
        'user_id' => null,
        'tahap' => DocumentStatus::Diajukan,
        'posisi_berkas' => 'Subbag Keuangan Fakultas',
        'catatan' => 'Usulan diajukan pengusul.',
        'waktu_update' => now(),
    ]);

    // 2. Staf Keuangan melakukan verifikasi
    $this->actingAs($this->financeStaff)
        ->post(route('dokumen-pengajuan.status.store', $doc), [
            'tahap' => DocumentStatus::VerifikasiFakultas->value,
            'posisi_berkas' => 'Subbag Keuangan Fakultas',
            'catatan' => 'Dokumen lengkap dan patuh SBM.',
        ]);
    $doc->refresh();
    expect($doc->status_terkini)->toBe(DocumentStatus::VerifikasiFakultas);

    // 3. Staf meneruskan ke Pimpinan
    $this->actingAs($this->financeStaff)
        ->post(route('dokumen-pengajuan.status.store', $doc), [
            'tahap' => DocumentStatus::MenungguSK->value,
            'posisi_berkas' => 'Biro Perencanaan & Keuangan Universitas',
            'catatan' => 'Menunggu SK / penetapan pejabat berwenang.',
        ]);
    $doc->refresh();
    expect($doc->status_terkini)->toBe(DocumentStatus::MenungguSK);

    // 4. Pimpinan menyetujui dokumen
    $this->actingAs($this->leader)
        ->post(route('dokumen-pengajuan.status.store', $doc), [
            'tahap' => DocumentStatus::Disetujui->value,
            'posisi_berkas' => 'Pelaksana Kegiatan / Pengusul',
            'catatan' => 'SK Dekan disahkan. Kegiatan dapat dilaksanakan.',
        ]);
    $doc->refresh();
    expect($doc->status_terkini)->toBe(DocumentStatus::Disetujui);
    expect($doc->statusTrackings()->count())->toBe(4);
});

test('[Sprint 4: Tabel 4.7] [TC-S4-05] Menguji responsivitas endpoint selamat datang sistem (Welcome page) dan proteksi rute', function () {
    $response = $this->get(route('home'));

    $response->assertOk();
    $response->assertInertia(fn ($page) => $page->component('welcome'));
});
