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
    $this->applicant = User::factory()->create([
        'name' => 'Dr. Ahmad Hidayat',
        'role' => UserRole::Pengusul,
        'unit' => 'Fakultas Ilmu Komputer',
    ]);

    $this->financeStaff = User::factory()->create([
        'name' => 'Siti Rahmawati, S.E.',
        'role' => UserRole::StafKeuangan,
        'unit' => 'Subbag Keuangan Fakultas',
    ]);

    $this->leader = User::factory()->create([
        'name' => 'Prof. Dr. Bambang Sutrisno',
        'role' => UserRole::Pimpinan,
        'unit' => 'Dekanat',
    ]);
});

test('applicant can submit a new document proposal and system automatically initializes stage 1 Diajukan', function () {
    $payload = [
        'nama_kegiatan' => 'Seminar Riset AI 2026',
        'jenis_anggaran' => 'BOPTN (Bantuan Operasional PTN)',
        'uraian' => 'Penyelenggaraan seminar riset tingkat nasional.',
        'tgl_pelaksanaan' => now()->subDays(30)->format('Y-m-d'),
        'total_usulan' => 25000000,
    ];

    $response = $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.store'), $payload);

    $document = DokumenPengajuan::where('nama_kegiatan', 'Seminar Riset AI 2026')->first();

    expect($document)->not->toBeNull();
    expect($document->status_terkini)->toBe(DocumentStatus::Diajukan);
    expect($document->user_id)->toBe($this->applicant->id);

    // Initial StatusTracking must be automatically created by the system
    $firstTracking = StatusTracking::where('dokumen_pengajuan_id', $document->id)->first();
    expect($firstTracking)->not->toBeNull();
    expect($firstTracking->tahap)->toBe(DocumentStatus::Diajukan);
    expect($firstTracking->posisi_berkas)->toBe('Subbag Keuangan Fakultas');
    expect($firstTracking->user_id)->toBeNull(); // Automatically set by System
    expect($firstTracking->updater_name)->toBe('Sistem (Otomatis)');

    $response->assertRedirect(route('dokumen-pengajuan.show', $document));
});

test('applicant can view their own document details and status timeline', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/9991',
        'nama_kegiatan' => 'Pelatihan Mahasiswa',
        'jenis_anggaran' => 'PNBP Fakultas',
        'uraian' => 'Pelatihan intensif bidang data science.',
        'tgl_pelaksanaan' => now()->subDays(14)->format('Y-m-d'),
        'total_usulan' => 10000000,
        'status_terkini' => DocumentStatus::Diajukan,
    ]);

    StatusTracking::create([
        'dokumen_pengajuan_id' => $document->id,
        'user_id' => null,
        'tahap' => DocumentStatus::Diajukan,
        'posisi_berkas' => 'Subbag Keuangan Fakultas',
        'catatan' => 'Usulan dan proposal telah dikirim pengusul.',
        'waktu_update' => now(),
    ]);

    $response = $this->actingAs($this->applicant)
        ->get(route('dokumen-pengajuan.show', $document));

    $response->assertOk();
    $response->assertInertia(fn ($page) => $page
        ->component('dokumen/show')
        ->has('document')
        ->has('stages')
        ->where('document.id', $document->id)
        ->where('document.status_terkini', DocumentStatus::Diajukan->value)
    );
});

test('finance staff can update status to Verifikasi Fakultas and record history', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/9992',
        'nama_kegiatan' => 'Workshop Kurikulum',
        'jenis_anggaran' => 'BOPTN',
        'uraian' => 'Uraian kegiatan workshop.',
        'tgl_pelaksanaan' => now()->subDays(20)->format('Y-m-d'),
        'total_usulan' => 15000000,
        'status_terkini' => DocumentStatus::Diajukan,
    ]);

    $response = $this->actingAs($this->financeStaff)
        ->post(route('dokumen-pengajuan.status.store', $document), [
            'tahap' => DocumentStatus::VerifikasiFakultas->value,
            'posisi_berkas' => 'Subbag Keuangan Fakultas',
            'catatan' => 'Kelengkapan dan kepatuhan SBM sedang diperiksa.',
        ]);

    $response->assertSessionHasNoErrors();
    $document->refresh();

    expect($document->status_terkini)->toBe(DocumentStatus::VerifikasiFakultas);

    $latestTracking = $document->latestStatusTracking;
    expect($latestTracking->tahap)->toBe(DocumentStatus::VerifikasiFakultas);
    expect($latestTracking->user_id)->toBe($this->financeStaff->id);
    expect($latestTracking->updater_name)->toBe($this->financeStaff->name);
    expect($latestTracking->catatan)->toBe('Kelengkapan dan kepatuhan SBM sedang diperiksa.');
});

test('updating to Perlu Revisi requires revision notes', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/9993',
        'nama_kegiatan' => 'Seminar Bisnis',
        'jenis_anggaran' => 'PNBP',
        'uraian' => 'Seminar kewirausahaan.',
        'tgl_pelaksanaan' => now()->subDays(25)->format('Y-m-d'),
        'total_usulan' => 8000000,
        'status_terkini' => DocumentStatus::VerifikasiFakultas,
    ]);

    // Attempt to set Perlu Revisi without notes
    $response = $this->actingAs($this->financeStaff)
        ->from(route('dokumen-pengajuan.show', $document))
        ->post(route('dokumen-pengajuan.status.store', $document), [
            'tahap' => DocumentStatus::PerluRevisi->value,
            'posisi_berkas' => 'Pengusul',
            'catatan' => '',
        ]);

    $response->assertSessionHasErrors(['catatan']);

    // Attempt with valid revision notes
    $validResponse = $this->actingAs($this->financeStaff)
        ->post(route('dokumen-pengajuan.status.store', $document), [
            'tahap' => DocumentStatus::PerluRevisi->value,
            'posisi_berkas' => 'Pengusul',
            'catatan' => 'Honor narasumber melebihi batas tarif SBM 2026. Mohon disesuaikan.',
        ]);

    $validResponse->assertSessionHasNoErrors();
    $document->refresh();
    expect($document->status_terkini)->toBe(DocumentStatus::PerluRevisi);
    expect($document->latestStatusTracking->catatan)->toBe('Honor narasumber melebihi batas tarif SBM 2026. Mohon disesuaikan.');
});

test('applicant cannot set staff-restricted stages', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/9994',
        'nama_kegiatan' => 'Kegiatan Mandiri',
        'jenis_anggaran' => 'BOPTN',
        'uraian' => 'Uraian pengajuan.',
        'tgl_pelaksanaan' => now()->subDays(30)->format('Y-m-d'),
        'total_usulan' => 5000000,
        'status_terkini' => DocumentStatus::Diajukan,
    ]);

    // Applicant tries to approve their own document directly
    $response = $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.status.store', $document), [
            'tahap' => DocumentStatus::DanaCair->value,
            'posisi_berkas' => 'Selesai (Staf Keuangan)',
        ]);

    // Authorization check fails (either 403 or validation error based on role)
    expect($response->status())->toBeIn([403, 302]);
    if ($response->status() === 302) {
        $response->assertSessionHasErrors('tahap');
    }
});

test('pimpinan can approve document to Disetujui, Kegiatan Berjalan', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/9995',
        'nama_kegiatan' => 'Konferensi Internasional',
        'jenis_anggaran' => 'RKA-K/L',
        'uraian' => 'Konferensi internasional tahunan.',
        'tgl_pelaksanaan' => now()->addMonths(1)->format('Y-m-d'),
        'total_usulan' => 30000000,
        'status_terkini' => DocumentStatus::MenungguSK,
    ]);

    $response = $this->actingAs($this->leader)
        ->post(route('dokumen-pengajuan.status.store', $document), [
            'tahap' => DocumentStatus::Disetujui->value,
            'posisi_berkas' => 'Pelaksana Kegiatan / Pengusul',
            'catatan' => 'SK Dekan terbit, alokasi dana disetujui.',
        ]);

    $response->assertSessionHasNoErrors();
    $document->refresh();
    expect($document->status_terkini)->toBe(DocumentStatus::Disetujui);
});

test('pimpinan can review document with approval and required reasoning note', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/8881',
        'nama_kegiatan' => 'Pekan Ilmiah Mahasiswa 2026',
        'unit_pengusul' => 'Program Studi Sistem Informasi',
        'jenis_anggaran' => 'Pagu Program Studi Sistem Informasi',
        'iku_target' => 'IKU 2: Mahasiswa Mendapat Pengalaman di Luar Kampus',
        'uraian' => 'Tujuan: Meningkatkan penalaran mahasiswa.',
        'tgl_pelaksanaan' => now()->subDays(5)->format('Y-m-d'),
        'total_usulan' => 18000000,
        'status_terkini' => DocumentStatus::MenungguSK,
    ]);

    $response = $this->actingAs($this->leader)
        ->post(route('dokumen-pengajuan.review-pimpinan', $document), [
            'keputusan' => 'Disetujui',
            'catatan' => 'Kegiatan selaras dengan target IKU 2. Disetujui untuk dilaksanakan.',
        ]);

    $response->assertSessionHasNoErrors();
    $document->refresh();
    expect($document->status_terkini)->toBe(DocumentStatus::Disetujui);
    expect($document->keputusan_pimpinan)->toBe('Disetujui');
    expect($document->catatan_pimpinan)->toBe('Kegiatan selaras dengan target IKU 2. Disetujui untuk dilaksanakan.');
});

test('pimpinan can reject document with mandatory reason', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/8882',
        'nama_kegiatan' => 'Studi Banding Luar Negeri',
        'unit_pengusul' => 'Program Studi Informatika',
        'jenis_anggaran' => 'Pagu Program Studi Informatika',
        'iku_target' => 'IKU 6: Program Studi Bekerjasama dengan Mitra Kelas Dunia',
        'uraian' => 'Tujuan studi banding ke mitra.',
        'tgl_pelaksanaan' => now()->subDays(2)->format('Y-m-d'),
        'total_usulan' => 50000000,
        'status_terkini' => DocumentStatus::MenungguSK,
    ]);

    $response = $this->actingAs($this->leader)
        ->post(route('dokumen-pengajuan.review-pimpinan', $document), [
            'keputusan' => 'Ditolak',
            'catatan' => 'Alokasi sisa pagu unit tidak mencukupi untuk perjalanan luar negeri tahun ini.',
        ]);

    $response->assertSessionHasNoErrors();
    $document->refresh();
    expect($document->status_terkini)->toBe(DocumentStatus::Ditolak);
    expect($document->keputusan_pimpinan)->toBe('Ditolak');
    expect($document->catatan_pimpinan)->toBe('Alokasi sisa pagu unit tidak mencukupi untuk perjalanan luar negeri tahun ini.');
});

test('applicant cannot revise or update a rejected document', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/8889',
        'nama_kegiatan' => 'Usulan Yang Sudah Ditolak',
        'unit_pengusul' => 'Program Studi Informatika',
        'jenis_anggaran' => 'Pagu Program Studi Informatika',
        'uraian' => 'Uraian kegiatan.',
        'tgl_pelaksanaan' => now()->addDays(10)->format('Y-m-d'),
        'total_usulan' => 15000000,
        'status_terkini' => DocumentStatus::Ditolak,
    ]);

    // Applicant tries to transition status back or revise
    $responseStatus = $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.status.store', $document), [
            'tahap' => DocumentStatus::VerifikasiFakultas->value,
            'posisi_berkas' => 'Subbag Keuangan Fakultas',
            'catatan' => 'Mencoba revisi berkas yang ditolak.',
        ]);
    $responseStatus->assertForbidden();

    // Applicant tries to delete rejected document
    $responseDelete = $this->actingAs($this->applicant)
        ->delete(route('dokumen-pengajuan.destroy', $document));
    $responseDelete->assertForbidden();
});

test('pimpinan only receives notifications for documents in Menunggu SK stage', function () {
    // Document in Diajukan
    DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/NOTIF1',
        'nama_kegiatan' => 'Kegiatan Baru Diajukan',
        'unit_pengusul' => 'Program Studi Fisika',
        'jenis_anggaran' => 'Pagu Fisika',
        'uraian' => 'Uraian.',
        'tgl_pelaksanaan' => now()->addDays(5)->format('Y-m-d'),
        'total_usulan' => 10000000,
        'status_terkini' => DocumentStatus::Diajukan,
    ]);

    // Document in Menunggu SK
    $skDoc = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/NOTIF2',
        'nama_kegiatan' => 'Kegiatan Siap Di-SK-kan',
        'unit_pengusul' => 'Program Studi Informatika',
        'jenis_anggaran' => 'Pagu Informatika',
        'uraian' => 'Uraian.',
        'tgl_pelaksanaan' => now()->addDays(10)->format('Y-m-d'),
        'total_usulan' => 25000000,
        'status_terkini' => DocumentStatus::MenungguSK,
    ]);

    $response = $this->actingAs($this->leader)
        ->get(route('dokumen-pengajuan.index'));

    $response->assertOk();
    $notifications = $response->viewData('page')['props']['notifications'] ?? [];

    // Notifications for pimpinan must only contain Menunggu SK
    $notifNumbers = collect($notifications)->pluck('nomor_pengajuan')->all();
    expect($notifNumbers)->toContain('PROP/2026/NOTIF2');
    expect($notifNumbers)->not->toContain('PROP/2026/NOTIF1');
});

test('applicant cannot execute pimpinan review decision', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/8883',
        'nama_kegiatan' => 'Seminar Himpunan',
        'unit_pengusul' => 'Program Studi Fisika',
        'jenis_anggaran' => 'Pagu Program Studi Fisika',
        'uraian' => 'Seminar fisika.',
        'tgl_pelaksanaan' => now()->subDays(1)->format('Y-m-d'),
        'total_usulan' => 5000000,
        'status_terkini' => DocumentStatus::MenungguSK,
    ]);

    $response = $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.review-pimpinan', $document), [
            'keputusan' => 'Disetujui',
            'catatan' => 'Saya setujui sendiri.',
        ]);

    $response->assertForbidden();
});

test('applicant can resubmit revision when document is in Perlu Revisi status', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/9996',
        'nama_kegiatan' => 'Revisi Usulan Pengabdian',
        'jenis_anggaran' => 'Hibah Pengabdian Masyarakat',
        'uraian' => 'Uraian pengabdian.',
        'tgl_pelaksanaan' => now()->subDays(20)->format('Y-m-d'),
        'total_usulan' => 12000000,
        'status_terkini' => DocumentStatus::PerluRevisi,
    ]);

    StatusTracking::create([
        'dokumen_pengajuan_id' => $document->id,
        'user_id' => $this->financeStaff->id,
        'tahap' => DocumentStatus::PerluRevisi,
        'posisi_berkas' => 'Pengusul',
        'catatan' => 'Mohon sesuaikan RAB honorarium.',
        'waktu_update' => now(),
    ]);

    $response = $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.status.store', $document), [
            'tahap' => DocumentStatus::VerifikasiFakultas->value,
            'posisi_berkas' => 'Subbag Keuangan Fakultas',
            'catatan' => 'RAB honorarium telah disesuaikan dengan SBM 2026.',
        ]);

    $response->assertSessionHasNoErrors();
    $document->refresh();
    expect($document->status_terkini)->toBe(DocumentStatus::VerifikasiFakultas);
});

test('expense proofs can be added and validated against Standar Biaya Masukan', function () {
    $sbm = StandarBiaya::create([
        'kategori' => 'Konsumsi',
        'uraian_belanja' => 'Makan Siang Rapat',
        'satuan' => 'Porsi',
        'batas_tarif' => 48000.00,
        'tahun' => 2026,
    ]);

    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/9997',
        'nama_kegiatan' => 'Kegiatan Konsumsi SPJ',
        'jenis_anggaran' => 'BOPTN',
        'uraian' => 'Konsumsi kegiatan.',
        'tgl_pelaksanaan' => now()->subDays(5)->format('Y-m-d'),
        'total_usulan' => 5000000,
        'status_terkini' => DocumentStatus::SpjDiverifikasi,
    ]);

    $response = $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.bukti-pengeluaran.store', $document), [
            'standar_biaya_id' => $sbm->id,
            'jenis_bukti' => 'Kuitansi Makan Siang (100 Porsi)',
            'nominal' => 45000.00, // Under SBM limit (48000)
            'status_fisik' => 'Lengkap & Asli',
        ]);

    $response->assertSessionHasNoErrors();

    $bukti = BuktiPengeluaran::where('dokumen_pengajuan_id', $document->id)->first();
    expect($bukti)->not->toBeNull();
    expect($bukti->status_validasi_sbm)->toBe('Sesuai SBM');
});

test('finance staff can view and add Standar Biaya Masukan', function () {
    $this->actingAs($this->financeStaff)
        ->get(route('standar-biaya.index'))
        ->assertOk();

    $this->actingAs($this->financeStaff)
        ->post(route('standar-biaya.store'), [
            'kategori' => 'Transportasi',
            'uraian_belanja' => 'Taksi Bandara Balikpapan - Kampus ITK',
            'satuan' => 'Kali',
            'batas_tarif' => 250000,
            'tahun' => 2026,
        ])
        ->assertRedirect();

    expect(StandarBiaya::where('uraian_belanja', 'Taksi Bandara Balikpapan - Kampus ITK')->exists())->toBeTrue();
});

test('applicant cannot create update or delete Standar Biaya Masukan', function () {
    $sbm = StandarBiaya::create([
        'kategori' => 'Honorarium',
        'uraian_belanja' => 'Honor Pemateri Uji',
        'satuan' => 'Orang/Jam',
        'batas_tarif' => 500000,
        'tahun' => 2026,
    ]);

    // Applicant can view the SBM catalog for reference
    $this->actingAs($this->applicant)
        ->get(route('standar-biaya.index'))
        ->assertOk();

    // Applicant cannot create SBM
    $this->actingAs($this->applicant)
        ->post(route('standar-biaya.store'), [
            'kategori' => 'Honorarium',
            'uraian_belanja' => 'Honor Ilegal',
            'satuan' => 'Orang/Jam',
            'batas_tarif' => 999999,
            'tahun' => 2026,
        ])
        ->assertForbidden();

    // Applicant cannot update SBM
    $this->actingAs($this->applicant)
        ->put(route('standar-biaya.update', $sbm), [
            'kategori' => 'Honorarium',
            'uraian_belanja' => 'Honor Diubah Ilegal',
            'satuan' => 'Orang/Jam',
            'batas_tarif' => 999999,
            'tahun' => 2026,
        ])
        ->assertForbidden();

    // Applicant cannot delete SBM
    $this->actingAs($this->applicant)
        ->delete(route('standar-biaya.destroy', $sbm))
        ->assertForbidden();

    expect(StandarBiaya::where('id', $sbm->id)->exists())->toBeTrue();
});

test('submitting document with rab items exceeding SBM is rejected by validation and requires revision', function () {
    $payload = [
        'nama_kegiatan' => 'Kegiatan dengan Honor Melebihi SBM',
        'unit_pengusul' => 'Program Studi Sistem Informasi',
        'uraian' => 'Uraian pengujian batas SBM.',
        'tgl_pelaksanaan' => now()->subDay()->format('Y-m-d'),
        'total_usulan' => 15000000,
        'rab_items' => json_encode([
            [
                'uraian' => 'Honor Narasumber',
                'volume' => 1,
                'hargaSatuan' => 1200000,
                'batasPaguSBM' => 900000, // Exceeded!
            ],
        ]),
    ];

    $response = $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.store'), $payload);

    $response->assertSessionHasErrors(['rab_items']);
    expect(DokumenPengajuan::where('nama_kegiatan', 'Kegiatan dengan Honor Melebihi SBM')->exists())->toBeFalse();
});

test('users directory and financial reports can be accessed by authorized staff', function () {
    $this->actingAs($this->financeStaff)
        ->get(route('pengguna.index'))
        ->assertOk();

    $this->actingAs($this->financeStaff)
        ->get(route('laporan.index'))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('laporan/index')
            ->has('anggaranByUnit')
            ->has('anggaranByAkun')
        );

    $this->actingAs($this->leader)
        ->get(route('laporan.index'))
        ->assertOk();
});

test('dedicated status tracking page loads active document and routes correctly', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/0099',
        'nama_kegiatan' => 'Workshop Kurikulum OBE 2026',
        'jenis_anggaran' => 'BOPTN',
        'uraian' => 'Pengembangan kurikulum.',
        'tgl_pelaksanaan' => now()->subDays(14)->format('Y-m-d'),
        'total_usulan' => 12500000,
        'status_terkini' => DocumentStatus::Diajukan,
    ]);

    StatusTracking::create([
        'dokumen_pengajuan_id' => $document->id,
        'user_id' => null,
        'tahap' => DocumentStatus::Diajukan,
        'posisi_berkas' => 'Subbag Keuangan Fakultas',
        'catatan' => 'Berkas usulan telah terkirim oleh pengusul.',
        'waktu_update' => now(),
    ]);

    // Access status-tracking.index
    $response = $this->actingAs($this->applicant)
        ->get(route('status-tracking.index'))
        ->assertOk();

    $response->assertInertia(fn ($page) => $page
        ->component('status-tracking/index')
        ->has('activeDocument')
        ->has('accessibleDocuments')
        ->has('stages')
        ->has('trackings')
    );

    // Access status-tracking.show redirects to status-tracking.index with dokumen_id
    $this->actingAs($this->applicant)
        ->get(route('status-tracking.show', $document))
        ->assertRedirect(route('status-tracking.index', ['dokumen_id' => $document->id]));
});

test('global search api returns matching documents and sbm items for command palette', function () {
    DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/9999',
        'nama_kegiatan' => 'Seminar Teknologi Cloud Balikpapan',
        'jenis_anggaran' => 'BOPTN (Bantuan Operasional PTN)',
        'uraian' => 'Pengujian pencarian sistem command palette.',
        'tgl_pelaksanaan' => now()->subDays(14)->format('Y-m-d'),
        'total_usulan' => 12000000,
        'status_terkini' => DocumentStatus::Diajukan,
    ]);

    StandarBiaya::create([
        'kategori' => 'Honorarium',
        'uraian_belanja' => 'Honorarium Keynote Speaker Cloud',
        'satuan' => 'Orang / Jam',
        'batas_tarif' => 950000,
        'tahun' => 2026,
    ]);

    // Unauthenticated request is rejected
    $this->getJson(route('api.search'))->assertUnauthorized();

    // Authenticated search query
    $response = $this->actingAs($this->applicant)
        ->getJson(route('api.search', ['q' => 'Cloud']))
        ->assertOk();

    $response->assertJsonStructure([
        'documents' => [
            '*' => ['id', 'nomor_pengajuan', 'nama_kegiatan', 'jenis_anggaran', 'total_usulan', 'status_terkini', 'url'],
        ],
        'sbm' => [
            '*' => ['id', 'kategori', 'uraian_belanja', 'satuan', 'batas_tarif', 'tahun', 'url'],
        ],
    ]);

    expect($response->json('documents'))->toHaveCount(1)
        ->and($response->json('documents.0.nomor_pengajuan'))->toBe('PROP/2026/9999')
        ->and($response->json('sbm'))->toHaveCount(1)
        ->and($response->json('sbm.0.uraian_belanja'))->toBe('Honorarium Keynote Speaker Cloud');
});

test('administrator or staff can register, update, and delete users from directory', function () {
    // 0. Mismatched password fails
    $mismatchResponse = $this->actingAs($this->financeStaff)
        ->post(route('pengguna.store'), [
            'name' => 'Test User',
            'email' => 'test.mismatch@itk.ac.id',
            'role' => 'pengusul',
            'password' => 'password123',
            'password_confirmation' => 'different123',
        ]);
    $mismatchResponse->assertSessionHasErrors(['password']);

    // 1. Register new user
    $response = $this->actingAs($this->financeStaff)
        ->post(route('pengguna.store'), [
            'name' => 'Dr. Budi Santoso, M.T.',
            'email' => 'budi.santoso@itk.ac.id',
            'nip_nim' => '198801122019031002',
            'unit' => 'Fakultas Sains dan Teknologi',
            'role' => 'pengusul',
            'password' => '',
            'password_confirmation' => '',
        ]);

    $response->assertRedirect(route('pengguna.index'))
        ->assertSessionHas('success');

    $newUser = User::where('email', 'budi.santoso@itk.ac.id')->first();
    expect($newUser)->not->toBeNull()
        ->and($newUser->name)->toBe('Dr. Budi Santoso, M.T.')
        ->and($newUser->role)->toBe(UserRole::Pengusul);

    // Verify default password was hashed
    expect(Hash::check('password', $newUser->password))->toBeTrue();

    // 2. Update user
    $updateResponse = $this->actingAs($this->financeStaff)
        ->put(route('pengguna.update', $newUser), [
            'name' => 'Prof. Dr. Budi Santoso, M.Eng.',
            'email' => 'budi.santoso@itk.ac.id',
            'nip_nim' => '198801122019031002',
            'unit' => 'Dekanat Sains dan Teknologi',
            'role' => 'pimpinan',
            'password' => 'newpassword123',
            'password_confirmation' => 'newpassword123',
        ]);

    $updateResponse->assertRedirect(route('pengguna.index'))
        ->assertSessionHas('success');

    $newUser->refresh();
    expect($newUser->name)->toBe('Prof. Dr. Budi Santoso, M.Eng.')
        ->and($newUser->role)->toBe(UserRole::Pimpinan);
    expect(Hash::check('newpassword123', $newUser->password))->toBeTrue();

    // 3. User cannot delete themselves
    $selfDeleteResponse = $this->actingAs($this->financeStaff)
        ->delete(route('pengguna.destroy', $this->financeStaff));

    $selfDeleteResponse->assertRedirect(route('pengguna.index'))
        ->assertSessionHas('error');

    // 4. Delete user
    $deleteResponse = $this->actingAs($this->financeStaff)
        ->delete(route('pengguna.destroy', $newUser));

    $deleteResponse->assertRedirect(route('pengguna.index'))
        ->assertSessionHas('success');

    expect(User::find($newUser->id))->toBeNull();
});

test('applicant can upload proposal PDF file and verifier can view and download it', function () {
    Storage::fake('public');

    $file = UploadedFile::fake()->create('proposal_kegiatan_mahasiswa.pdf', 1024, 'application/pdf');

    $payload = [
        'nama_kegiatan' => 'Lomba Inovasi Mahasiswa FSTI 2026',
        'jenis_anggaran' => 'PNBP Fakultas (RAB Mahasiswa/Fakultas)',
        'uraian' => 'Pelaksanaan lomba inovasi mahasiswa ITK.',
        'tgl_pelaksanaan' => now()->subDays(20)->format('Y-m-d'),
        'total_usulan' => 12000000,
        'file_proposal' => $file,
    ];

    $response = $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.store'), $payload);

    $document = DokumenPengajuan::where('nama_kegiatan', 'Lomba Inovasi Mahasiswa FSTI 2026')->first();
    expect($document)->not->toBeNull();
    expect($document->file_proposal)->not->toBeNull();
    Storage::disk('public')->assertExists($document->file_proposal);

    // Tendik (Verifikator) can view proposal PDF inline
    $viewResponse = $this->actingAs($this->financeStaff)
        ->get(route('dokumen-pengajuan.proposal.view', $document));

    $viewResponse->assertOk()
        ->assertHeader('Content-Type', 'application/pdf');

    // Tendik (Verifikator) can download proposal PDF
    $downloadResponse = $this->actingAs($this->financeStaff)
        ->get(route('dokumen-pengajuan.proposal.download', $document));

    $downloadResponse->assertOk();
});

test('applicant can upload proposal and separated supporting documents and verifier can view and download both', function () {
    Storage::fake('public');

    $proposalFile = UploadedFile::fake()->create('proposal_kak_rab.pdf', 1024, 'application/pdf');
    $lampiranFile = UploadedFile::fake()->create('rincian_anggaran_detail.xlsx', 512, 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

    $payload = [
        'nama_kegiatan' => 'Pelatihan Cloud Computing 2026',
        'unit_pengusul' => 'Program Studi Informatika',
        'jenis_anggaran' => 'Pagu Program Studi Informatika',
        'uraian' => 'Pelatihan intensif komputasi awan bagi mahasiswa.',
        'tgl_pelaksanaan' => now()->subDays(10)->format('Y-m-d'),
        'total_usulan' => 8500000,
        'file_proposal' => $proposalFile,
        'file_pendukung' => $lampiranFile,
    ];

    $response = $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.store'), $payload);

    $document = DokumenPengajuan::where('nama_kegiatan', 'Pelatihan Cloud Computing 2026')->first();
    expect($document)->not->toBeNull();
    expect($document->file_proposal)->not->toBeNull();
    expect($document->file_pendukung)->not->toBeNull();

    Storage::disk('public')->assertExists($document->file_proposal);
    Storage::disk('public')->assertExists($document->file_pendukung);

    // Tendik can view supporting document
    $this->actingAs($this->financeStaff)
        ->get(route('dokumen-pengajuan.pendukung.view', $document))
        ->assertOk()
        ->assertHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');

    // Tendik can download supporting document
    $this->actingAs($this->financeStaff)
        ->get(route('dokumen-pengajuan.pendukung.download', $document))
        ->assertOk();

    // Verifikasi penolakan jika file pendukung berupa gambar (.jpg) atau zip (.zip)
    $rejectedPayload = $payload;
    $rejectedPayload['file_pendukung'] = UploadedFile::fake()->create('poster.jpg', 500, 'image/jpeg');
    $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.store'), $rejectedPayload)
        ->assertSessionHasErrors(['file_pendukung']);

    $rejectedPayloadZip = $payload;
    $rejectedPayloadZip['file_pendukung'] = UploadedFile::fake()->create('arsip.zip', 500, 'application/zip');
    $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.store'), $rejectedPayloadZip)
        ->assertSessionHasErrors(['file_pendukung']);

    // Deleting document also deletes both files from storage
    $this->actingAs($this->applicant)
        ->delete(route('dokumen-pengajuan.destroy', $document));

    Storage::disk('public')->assertMissing($document->file_proposal);
    Storage::disk('public')->assertMissing($document->file_pendukung);
});

test('applicant can re-upload revised proposal file when resubmitting revision', function () {
    Storage::fake('public');

    $initialFile = UploadedFile::fake()->create('initial_proposal.pdf', 500, 'application/pdf');
    $initialPath = $initialFile->store('proposals', 'public');

    $doc = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/9999',
        'nama_kegiatan' => 'Kegiatan Revisi RAB Mahasiswa',
        'jenis_anggaran' => 'PNBP Fakultas',
        'uraian' => 'Rincian kegiatan yang direvisi.',
        'tgl_pelaksanaan' => now()->subDays(20)->format('Y-m-d'),
        'total_usulan' => 10000000,
        'status_terkini' => DocumentStatus::PerluRevisi,
        'file_proposal' => $initialPath,
    ]);

    $revisedFile = UploadedFile::fake()->create('revised_proposal_fixed_rab.pdf', 750, 'application/pdf');

    $response = $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.status.store', $doc), [
            'tahap' => DocumentStatus::VerifikasiFakultas->value,
            'posisi_berkas' => 'Subbag Keuangan Fakultas',
            'catatan' => 'Sudah direvisi sesuai catatan SBM konsumsi.',
            'file_proposal' => $revisedFile,
        ]);

    $response->assertRedirect()
        ->assertSessionHas('success');

    $doc->refresh();
    expect($doc->status_terkini)->toBe(DocumentStatus::VerifikasiFakultas);
    expect($doc->file_proposal)->not->toBe($initialPath);
    Storage::disk('public')->assertExists($doc->file_proposal);
});

test('demo switch user endpoint allows switching between Mahasiswa, Tendik, and Admin roles', function () {
    $mahasiswa = User::factory()->create([
        'name' => 'Raihan Iqbal',
        'email' => 'mahasiswa.demo@itk.ac.id',
        'role' => UserRole::Pengusul,
    ]);

    $tendik = User::factory()->create([
        'name' => 'Dwitami, S.E.',
        'email' => 'tendik.demo@itk.ac.id',
        'role' => UserRole::StafKeuangan,
    ]);

    // Switch to Mahasiswa
    $responseMahasiswa = $this->actingAs($this->applicant)
        ->post(route('demo.switch-user'), [
            'email' => 'mahasiswa.demo@itk.ac.id',
        ]);

    $responseMahasiswa->assertRedirect();
    $this->assertAuthenticatedAs($mahasiswa);

    // Switch to Tendik
    $responseTendik = $this->actingAs($mahasiswa)
        ->post(route('demo.switch-user'), [
            'email' => 'tendik.demo@itk.ac.id',
        ]);

    $responseTendik->assertRedirect();
    $this->assertAuthenticatedAs($tendik);
});

test('applicant can delete document when in Diajukan status', function () {
    Storage::fake('public');

    $file = UploadedFile::fake()->create('proposal_dummy.pdf', 300, 'application/pdf');
    $filePath = $file->store('proposals', 'public');

    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/8881',
        'nama_kegiatan' => 'Kegiatan Dibatalkan Mahasiswa',
        'jenis_anggaran' => 'PNBP Fakultas',
        'uraian' => 'Uraian pengajuan yang akan dihapus.',
        'tgl_pelaksanaan' => now()->subDays(14)->format('Y-m-d'),
        'total_usulan' => 5000000,
        'file_proposal' => $filePath,
        'status_terkini' => DocumentStatus::Diajukan,
    ]);

    $this->actingAs($this->applicant);
    expect($document->can_delete)->toBeTrue();

    $response = $this->delete(route('dokumen-pengajuan.destroy', $document));

    $response->assertRedirect(route('dokumen-pengajuan.index'))
        ->assertSessionHas('success');

    $this->assertDatabaseMissing('dokumen_pengajuans', [
        'id' => $document->id,
    ]);

    Storage::disk('public')->assertMissing($filePath);
});

test('applicant can delete document when in Perlu Revisi status', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/8882',
        'nama_kegiatan' => 'Kegiatan Dibatalkan Saat Revisi',
        'jenis_anggaran' => 'BOPTN',
        'uraian' => 'Uraian pengajuan.',
        'tgl_pelaksanaan' => now()->subDays(20)->format('Y-m-d'),
        'total_usulan' => 8000000,
        'status_terkini' => DocumentStatus::PerluRevisi,
    ]);

    $response = $this->actingAs($this->applicant)
        ->delete(route('dokumen-pengajuan.destroy', $document));

    $response->assertRedirect(route('dokumen-pengajuan.index'));
    $this->assertDatabaseMissing('dokumen_pengajuans', ['id' => $document->id]);
});

test('applicant cannot delete document once it is under Verifikasi Fakultas or further', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/8883',
        'nama_kegiatan' => 'Kegiatan Sedang Diverifikasi',
        'jenis_anggaran' => 'PNBP Fakultas',
        'uraian' => 'Uraian pengajuan.',
        'tgl_pelaksanaan' => now()->subDays(20)->format('Y-m-d'),
        'total_usulan' => 15000000,
        'status_terkini' => DocumentStatus::VerifikasiFakultas,
    ]);

    $response = $this->actingAs($this->applicant)
        ->delete(route('dokumen-pengajuan.destroy', $document));

    $response->assertForbidden();
    $this->assertDatabaseHas('dokumen_pengajuans', ['id' => $document->id]);
});

test('administrator can delete document in any status', function () {
    $admin = User::factory()->create([
        'name' => 'Admin Keuangan',
        'role' => UserRole::Admin,
    ]);

    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/8884',
        'nama_kegiatan' => 'Dokumen Dihapus Admin',
        'jenis_anggaran' => 'RKA-K/L',
        'uraian' => 'Uraian pengajuan.',
        'tgl_pelaksanaan' => now()->subDays(10)->format('Y-m-d'),
        'total_usulan' => 20000000,
        'status_terkini' => DocumentStatus::Disetujui,
    ]);

    $response = $this->actingAs($admin)
        ->delete(route('dokumen-pengajuan.destroy', $document));

    $response->assertRedirect(route('dokumen-pengajuan.index'));
    $this->assertDatabaseMissing('dokumen_pengajuans', ['id' => $document->id]);
});

test('finance staff (tendik) can delete document when in Diajukan status', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/8885',
        'nama_kegiatan' => 'Kegiatan Fiktif Dihapus Tendik',
        'jenis_anggaran' => 'PNBP Fakultas',
        'uraian' => 'Uraian pengajuan.',
        'tgl_pelaksanaan' => now()->subDays(15)->format('Y-m-d'),
        'total_usulan' => 10000000,
        'status_terkini' => DocumentStatus::Diajukan,
    ]);

    $this->actingAs($this->financeStaff);
    expect($document->can_delete)->toBeTrue();

    $response = $this->delete(route('dokumen-pengajuan.destroy', $document));

    $response->assertRedirect(route('dokumen-pengajuan.index'));
    $this->assertDatabaseMissing('dokumen_pengajuans', ['id' => $document->id]);
});

test('submitting new proposal generates unique nomor_pengajuan even when previous documents were deleted and gaps exist', function () {
    $year = now()->format('Y');

    // Create 0001, 0002, 0004 (0003 is deleted/missing gap)
    DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => "PROP/{$year}/0001",
        'nama_kegiatan' => 'Kegiatan 1',
        'jenis_anggaran' => 'PNBP Fakultas',
        'uraian' => 'Uraian 1',
        'tgl_pelaksanaan' => now()->subDays(10)->format('Y-m-d'),
        'total_usulan' => 1000000,
        'status_terkini' => DocumentStatus::Diajukan,
    ]);

    DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => "PROP/{$year}/0002",
        'nama_kegiatan' => 'Kegiatan 2',
        'jenis_anggaran' => 'PNBP Fakultas',
        'uraian' => 'Uraian 2',
        'tgl_pelaksanaan' => now()->subDays(10)->format('Y-m-d'),
        'total_usulan' => 2000000,
        'status_terkini' => DocumentStatus::Diajukan,
    ]);

    DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => "PROP/{$year}/0004",
        'nama_kegiatan' => 'Kegiatan 4',
        'jenis_anggaran' => 'PNBP Fakultas',
        'uraian' => 'Uraian 4',
        'tgl_pelaksanaan' => now()->subDays(10)->format('Y-m-d'),
        'total_usulan' => 4000000,
        'status_terkini' => DocumentStatus::Diajukan,
    ]);

    // Total count is 3. If count() + 1 was used, it would try to create 0004 and crash!
    // With generateNextNomorPengajuan(), it must detect max 4 and safely generate 0005.
    $payload = [
        'nama_kegiatan' => 'Kegiatan Baru Pasca Hapus',
        'jenis_anggaran' => 'PNBP Fakultas',
        'uraian' => 'Uraian kegiatan baru.',
        'tgl_pelaksanaan' => now()->subDays(20)->format('Y-m-d'),
        'total_usulan' => 5000000,
    ];

    $response = $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.store'), $payload);

    $newDoc = DokumenPengajuan::where('nama_kegiatan', 'Kegiatan Baru Pasca Hapus')->first();
    expect($newDoc)->not->toBeNull();
    expect($newDoc->nomor_pengajuan)->toBe("PROP/{$year}/0005");
    $response->assertRedirect(route('dokumen-pengajuan.show', $newDoc));
});

test('finance staff cannot approve document to Disetujui, Kegiatan Berjalan (only pimpinan can)', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/8991',
        'nama_kegiatan' => 'Kegiatan Menunggu SK',
        'jenis_anggaran' => 'BOPTN',
        'uraian' => 'Menunggu persetujuan SK.',
        'tgl_pelaksanaan' => now()->subDays(5)->format('Y-m-d'),
        'total_usulan' => 10000000,
        'status_terkini' => DocumentStatus::MenungguSK,
    ]);

    // Finance staff attempts to approve document
    $response = $this->actingAs($this->financeStaff)
        ->post(route('dokumen-pengajuan.status.store', $document), [
            'tahap' => DocumentStatus::Disetujui->value,
            'posisi_berkas' => 'Pelaksana Kegiatan',
            'catatan' => 'Staff coba menyetujui langsung.',
        ]);

    $response->assertSessionHasErrors('tahap');
    $document->refresh();
    expect($document->status_terkini)->toBe(DocumentStatus::MenungguSK);
});

test('status transition cannot skip stages sequentially (anti loncat-loncat)', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/8992',
        'nama_kegiatan' => 'Kegiatan Verifikasi Awal',
        'jenis_anggaran' => 'BOPTN',
        'uraian' => 'Baru diajukan.',
        'tgl_pelaksanaan' => now()->subDays(5)->format('Y-m-d'),
        'total_usulan' => 12000000,
        'status_terkini' => DocumentStatus::VerifikasiFakultas,
    ]);

    // Staff tries to jump directly to Dana Cair from Verifikasi Fakultas
    $response = $this->actingAs($this->financeStaff)
        ->post(route('dokumen-pengajuan.status.store', $document), [
            'tahap' => DocumentStatus::DanaCair->value,
            'posisi_berkas' => 'Selesai (Staf Keuangan)',
            'catatan' => 'Langsung cairkan tanpa SPJ dan SK.',
        ]);

    $response->assertSessionHasErrors('tahap');
    $document->refresh();
    expect($document->status_terkini)->toBe(DocumentStatus::VerifikasiFakultas);
});

test('pengusul does not receive verifikasi queue data on dokumen index', function () {
    $response = $this->actingAs($this->applicant)
        ->get(route('dokumen-pengajuan.index'));

    $response->assertOk();
    $response->assertInertia(fn ($page) => $page
        ->component('dokumen/index')
        ->where('verifikasiDocuments', null)
        ->where('verifikasiStats', null)
    );
});

test('pimpinan and finance staff receive verifikasi queue data on dokumen index', function () {
    // Leader (Dekan / Wadek) must have access to Verifikasi Dokumen queue
    $responseLeader = $this->actingAs($this->leader)
        ->get(route('dokumen-pengajuan.index'));

    $responseLeader->assertOk();
    $responseLeader->assertInertia(fn ($page) => $page
        ->component('dokumen/index')
        ->has('verifikasiDocuments')
        ->has('verifikasiStats')
    );

    // Finance staff also has access to Verifikasi Dokumen queue
    $responseStaff = $this->actingAs($this->financeStaff)
        ->get(route('dokumen-pengajuan.index'));

    $responseStaff->assertOk();
    $responseStaff->assertInertia(fn ($page) => $page
        ->component('dokumen/index')
        ->has('verifikasiDocuments')
        ->has('verifikasiStats')
    );
});

test('applicant cannot upload SPJ before document is approved (status is locked)', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/8993',
        'nama_kegiatan' => 'Kegiatan Belum Disetujui',
        'jenis_anggaran' => 'BOPTN',
        'uraian' => 'Dokumen masih dalam tahap awal.',
        'tgl_pelaksanaan' => now()->subDays(5)->format('Y-m-d'),
        'total_usulan' => 5000000,
        'status_terkini' => DocumentStatus::Diajukan,
    ]);

    $response = $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.bukti-pengeluaran.store', $document), [
            'jenis_bukti' => 'Kuitansi Pembelian Kertas',
            'nominal' => 250000,
            'status_fisik' => 'Lengkap & Asli',
        ]);

    $response->assertForbidden();
});

test('applicant can upload SPJ receipts (PDF/JPG/PNG) after approval and submit to SPJ Diterima & Diverifikasi', function () {
    Storage::fake('public');

    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/8994',
        'nama_kegiatan' => 'Kegiatan Selesai Pelaksanaan',
        'jenis_anggaran' => 'BOPTN',
        'uraian' => 'Kegiatan telah berlangsung, pengusul mengunggah SPJ.',
        'tgl_pelaksanaan' => now()->subDays(2)->format('Y-m-d'),
        'total_usulan' => 7000000,
        'status_terkini' => DocumentStatus::Disetujui,
    ]);

    // Applicant uploads an image receipt (JPG/PNG allowed)
    $imageReceipt = UploadedFile::fake()->create('struk_belanja.jpg', 300, 'image/jpeg');

    $responseUpload = $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.bukti-pengeluaran.store', $document), [
            'jenis_bukti' => 'Struk Belanja ATK & Banner',
            'nominal' => 1500000,
            'status_fisik' => 'Lengkap & Asli',
            'file_bukti' => $imageReceipt,
        ]);

    $responseUpload->assertRedirect();
    $this->assertDatabaseHas('bukti_pengeluarans', [
        'dokumen_pengajuan_id' => $document->id,
        'jenis_bukti' => 'Struk Belanja ATK & Banner',
        'nominal' => 1500000,
    ]);

    // Applicant submits SPJ to Subbag Keuangan
    $responseSubmitSpj = $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.status.store', $document), [
            'tahap' => DocumentStatus::SpjDiverifikasi->value,
            'posisi_berkas' => 'Subbag Keuangan Fakultas',
            'catatan' => 'Berkas bukti belanja SPJ fisik dan nota kuitansi telah diserahkan lengkap.',
        ]);

    $responseSubmitSpj->assertRedirect();
    $document->refresh();
    expect($document->status_terkini)->toBe(DocumentStatus::SpjDiverifikasi);
});

test('finance staff can advance status through Diteruskan ke PPK, Diproses di SAKTI, and Dana Cair', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/8995',
        'nama_kegiatan' => 'Kegiatan SPJ Selesai Diperiksa',
        'jenis_anggaran' => 'BOPTN',
        'uraian' => 'SPJ sudah lengkap di Subbag Keuangan.',
        'tgl_pelaksanaan' => now()->subDays(3)->format('Y-m-d'),
        'total_usulan' => 10000000,
        'status_terkini' => DocumentStatus::SpjDiverifikasi,
    ]);

    BuktiPengeluaran::create([
        'dokumen_pengajuan_id' => $document->id,
        'jenis_bukti' => 'Kuitansi Pembelian ATK & Konsumsi',
        'nominal' => 5000000,
        'status_fisik' => 'Lengkap & Asli',
    ]);

    // Step 1: Staff forwards SPJ to PPK
    $resToPpk = $this->actingAs($this->financeStaff)
        ->post(route('dokumen-pengajuan.status.store', $document), [
            'tahap' => DocumentStatus::DiteruskanPPK->value,
            'posisi_berkas' => 'Ruang PPK Institut / Fakultas',
            'catatan' => 'SPJ lengkap diverifikasi staf keuangan, diteruskan ke Pejabat Pembuat Komitmen.',
        ]);

    $resToPpk->assertRedirect();
    $document->refresh();
    expect($document->status_terkini)->toBe(DocumentStatus::DiteruskanPPK);

    // Step 2: PPK authorizes, Staf Keuangan records in SAKTI
    $resToSakti = $this->actingAs($this->financeStaff)
        ->post(route('dokumen-pengajuan.status.store', $document), [
            'tahap' => DocumentStatus::DiprosesSakti->value,
            'posisi_berkas' => 'Staf Keuangan (Modul SAKTI)',
            'catatan' => 'Disetujui PPK, SPM/SPP diinputkan pada aplikasi SAKTI Kemenkeu.',
        ]);

    $resToSakti->assertRedirect();
    $document->refresh();
    expect($document->status_terkini)->toBe(DocumentStatus::DiprosesSakti);

    // Step 3a: Attempting to advance to Dana Cair WITHOUT recording SAKTI Realization is blocked
    $resBlocked = $this->actingAs($this->financeStaff)
        ->post(route('dokumen-pengajuan.status.store', $document), [
            'tahap' => DocumentStatus::DanaCair->value,
            'posisi_berkas' => 'Selesai (Staf Keuangan)',
            'catatan' => 'Mencoba mencairkan tanpa mencatat data realisasi SAKTI.',
        ]);

    $resBlocked->assertSessionHasErrors(['tahap']);
    $document->refresh();
    expect($document->status_terkini)->toBe(DocumentStatus::DiprosesSakti);

    // Step 3b: Finance staff records SAKTI Realization (SP2D number and real expense)
    $this->actingAs($this->financeStaff)
        ->post(route('dokumen-pengajuan.realisasi-anggaran.store', $document), [
            'nomor_sp2d' => 'SP2D-2601999/KEMENKEU/2026',
            'kategori_akun' => '521211 - Belanja Bahan',
            'total_realisasi' => 4500000.00,
            'status_pencairan' => 'Diproses di SAKTI',
        ])
        ->assertRedirect();

    // Step 3c: Now Staf Keuangan can safely finalize disbursement (Dana Cair)
    $resToCair = $this->actingAs($this->financeStaff)
        ->post(route('dokumen-pengajuan.status.store', $document), [
            'tahap' => DocumentStatus::DanaCair->value,
            'posisi_berkas' => 'Selesai (Staf Keuangan)',
            'catatan' => 'SP2D terbit, dana telah ditransfer ke rekening pengusul.',
        ]);

    $resToCair->assertRedirect();
    $document->refresh();
    expect($document->status_terkini)->toBe(DocumentStatus::DanaCair);
});

test('applicant cannot submit SPJ to Subbag Keuangan without uploading proof of expense', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/8996',
        'nama_kegiatan' => 'Kegiatan Tanpa Bukti Belanja',
        'jenis_anggaran' => 'BOPTN',
        'uraian' => 'Pengusul mencoba mengirim SPJ tanpa mengunggah kuitansi.',
        'tgl_pelaksanaan' => now()->subDays(2)->format('Y-m-d'),
        'total_usulan' => 6000000,
        'status_terkini' => DocumentStatus::Disetujui,
    ]);

    expect($document->buktiPengeluarans()->count())->toBe(0);

    $response = $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.status.store', $document), [
            'tahap' => DocumentStatus::SpjDiverifikasi->value,
            'posisi_berkas' => 'Subbag Keuangan Fakultas',
            'catatan' => 'Mencoba menyerahkan tanpa kuitansi.',
        ]);

    $response->assertSessionHasErrors('tahap');
    $document->refresh();
    expect($document->status_terkini)->toBe(DocumentStatus::Disetujui);
});

test('finance staff cannot advance document to Diteruskan ke PPK without proof of expense', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/8997',
        'nama_kegiatan' => 'Kegiatan Tanpa Kuitansi ke PPK',
        'jenis_anggaran' => 'BOPTN',
        'uraian' => 'Dokumen di status SPJ tapi bukti pengeluaran kosong.',
        'tgl_pelaksanaan' => now()->subDays(4)->format('Y-m-d'),
        'total_usulan' => 8000000,
        'status_terkini' => DocumentStatus::SpjDiverifikasi,
    ]);

    expect($document->buktiPengeluarans()->count())->toBe(0);

    $response = $this->actingAs($this->financeStaff)
        ->post(route('dokumen-pengajuan.status.store', $document), [
            'tahap' => DocumentStatus::DiteruskanPPK->value,
            'posisi_berkas' => 'Ruang PPK Institut / Fakultas',
            'catatan' => 'Mencoba teruskan ke PPK padahal bukti kuitansi masih kosong.',
        ]);

    $response->assertSessionHasErrors('tahap');
    $document->refresh();
    expect($document->status_terkini)->toBe(DocumentStatus::SpjDiverifikasi);
});

test('submitting proof of expense with out of range nominal is intercepted by validation', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/8998',
        'nama_kegiatan' => 'Kegiatan Pengujian Batas Nominal',
        'jenis_anggaran' => 'BOPTN',
        'uraian' => 'Uji batas maksimal nominal pengeluaran agar tidak error MySQL.',
        'tgl_pelaksanaan' => now()->subDays(2)->format('Y-m-d'),
        'total_usulan' => 10000000,
        'status_terkini' => DocumentStatus::Disetujui,
    ]);

    // Attempting to send 24000000000000000 (17 digits) which caused MySQL 1264 Out of range
    $response = $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.bukti-pengeluaran.store', $document), [
            'jenis_bukti' => 'Pembelian Skala Raksasa',
            'nominal' => '24000000000000000',
        ]);

    $response->assertSessionHasErrors('nominal');
    expect($document->buktiPengeluarans()->count())->toBe(0);
});

test('applicant can submit document proposal with specific DJPb MAK kode akun', function () {
    $payload = [
        'nama_kegiatan' => 'Kuliah Tamu Pakar Industri 2026',
        'unit_pengusul' => 'Program Studi Sistem Informasi',
        'jenis_anggaran' => 'BOPTN',
        'kode_akun' => '521213 - Belanja Honor Output Kegiatan',
        'uraian' => 'Honorarium pemateri praktisi IT enterprise.',
        'tgl_pelaksanaan' => now()->subDays(5)->format('Y-m-d'),
        'total_usulan' => 7500000,
    ];

    $response = $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.store'), $payload);

    $response->assertRedirect();

    $doc = DokumenPengajuan::where('nama_kegiatan', 'Kuliah Tamu Pakar Industri 2026')->first();
    expect($doc)->not->toBeNull();
    expect($doc->kode_akun)->toBe('521213 - Belanja Honor Output Kegiatan');
});

test('finance staff and pimpinan are forbidden from creating new proposals', function () {
    // Finance staff (Tendik/Verifikator) cannot access create form
    $this->actingAs($this->financeStaff)
        ->get(route('dokumen-pengajuan.create'))
        ->assertForbidden();

    // Finance staff cannot submit new proposal
    $this->actingAs($this->financeStaff)
        ->post(route('dokumen-pengajuan.store'), [
            'nama_kegiatan' => 'Usulan Tendik Ilegal',
            'unit_pengusul' => 'Subbag Keuangan',
            'jenis_anggaran' => 'BOPTN',
            'uraian' => 'Pengujian blokir role staf keuangan.',
            'tgl_pelaksanaan' => now()->format('Y-m-d'),
            'total_usulan' => 1000000,
        ])
        ->assertForbidden();

    // Leader (Pimpinan / Dekan) cannot access create form
    $this->actingAs($this->leader)
        ->get(route('dokumen-pengajuan.create'))
        ->assertForbidden();

    // Leader cannot submit new proposal
    $this->actingAs($this->leader)
        ->post(route('dokumen-pengajuan.store'), [
            'nama_kegiatan' => 'Usulan Pimpinan Ilegal',
            'unit_pengusul' => 'Pimpinan Fakultas',
            'jenis_anggaran' => 'BOPTN',
            'uraian' => 'Pengujian blokir role pimpinan.',
            'tgl_pelaksanaan' => now()->format('Y-m-d'),
            'total_usulan' => 1000000,
        ])
        ->assertForbidden();

    // Applicant can access create form
    $this->actingAs($this->applicant)
        ->get(route('dokumen-pengajuan.create'))
        ->assertOk();
});

test('finance staff and pimpinan are forbidden from adding or deleting SPJ proofs', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/7788',
        'nama_kegiatan' => 'Kegiatan Seminar AI',
        'jenis_anggaran' => 'BOPTN',
        'uraian' => 'Uraian pengujian SPJ role.',
        'tgl_pelaksanaan' => now()->subDays(2)->format('Y-m-d'),
        'total_usulan' => 3000000,
        'status_terkini' => DocumentStatus::Disetujui,
    ]);

    // Finance staff cannot store SPJ
    $this->actingAs($this->financeStaff)
        ->post(route('dokumen-pengajuan.bukti-pengeluaran.store', $document), [
            'jenis_bukti' => 'Kuitansi Ilegal Tendik',
            'nominal' => 200000,
        ])
        ->assertForbidden();

    // Pimpinan cannot store SPJ
    $this->actingAs($this->leader)
        ->post(route('dokumen-pengajuan.bukti-pengeluaran.store', $document), [
            'jenis_bukti' => 'Kuitansi Ilegal Pimpinan',
            'nominal' => 200000,
        ])
        ->assertForbidden();

    // Applicant can store SPJ
    $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.bukti-pengeluaran.store', $document), [
            'jenis_bukti' => 'Kuitansi Resmi Mahasiswa',
            'nominal' => 200000,
        ])
        ->assertRedirect();

    $bukti = BuktiPengeluaran::where('dokumen_pengajuan_id', $document->id)->first();
    expect($bukti)->not->toBeNull();

    // Finance staff cannot delete SPJ
    $this->actingAs($this->financeStaff)
        ->delete(route('dokumen-pengajuan.bukti-pengeluaran.destroy', [$document, $bukti]))
        ->assertForbidden();

    // Pimpinan cannot delete SPJ
    $this->actingAs($this->leader)
        ->delete(route('dokumen-pengajuan.bukti-pengeluaran.destroy', [$document, $bukti]))
        ->assertForbidden();

    // Applicant can delete SPJ
    $this->actingAs($this->applicant)
        ->delete(route('dokumen-pengajuan.bukti-pengeluaran.destroy', [$document, $bukti]))
        ->assertRedirect();

    expect(BuktiPengeluaran::where('id', $bukti->id)->exists())->toBeFalse();
});

test('finance staff can filter documents by SPJ Diterima & Diverifikasi and Disetujui', function () {
    DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/8991',
        'nama_kegiatan' => 'Kegiatan SPJ Diterima',
        'jenis_anggaran' => 'RKA-K/L',
        'uraian' => 'Uraian pengajuan.',
        'tgl_pelaksanaan' => now()->subDays(10)->format('Y-m-d'),
        'total_usulan' => 20000000,
        'status_terkini' => DocumentStatus::SpjDiverifikasi,
    ]);

    DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/8992',
        'nama_kegiatan' => 'Kegiatan Disetujui',
        'jenis_anggaran' => 'RKA-K/L',
        'uraian' => 'Uraian pengajuan.',
        'tgl_pelaksanaan' => now()->subDays(10)->format('Y-m-d'),
        'total_usulan' => 20000000,
        'status_terkini' => DocumentStatus::Disetujui,
    ]);

    $this->actingAs($this->financeStaff)
        ->get('/dokumen-pengajuan?tab=verifikasi&v_search=&v_status=' . urlencode(DocumentStatus::SpjDiverifikasi->value))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('dokumen/index')
            ->has('verifikasiDocuments.data')
            ->where('filters.v_status', DocumentStatus::SpjDiverifikasi->value)
        );

    $this->actingAs($this->financeStaff)
        ->get('/dokumen-pengajuan?tab=verifikasi&v_search=&v_status=' . urlencode(DocumentStatus::Disetujui->value))
        ->assertOk()
        ->assertInertia(fn ($page) => $page
            ->component('dokumen/index')
            ->has('verifikasiDocuments.data')
            ->where('filters.v_status', DocumentStatus::Disetujui->value)
        );
});

test('finance staff can return document from SPJ Diterima to Perlu Revisi with revision note', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/8993',
        'nama_kegiatan' => 'Kegiatan SPJ Kurang Lengkap',
        'jenis_anggaran' => 'BOPTN',
        'uraian' => 'Uraian pengajuan.',
        'tgl_pelaksanaan' => now()->subDays(10)->format('Y-m-d'),
        'total_usulan' => 20000000,
        'status_terkini' => DocumentStatus::SpjDiverifikasi,
        'keputusan_pimpinan' => 'Disetujui',
    ]);

    BuktiPengeluaran::create([
        'dokumen_pengajuan_id' => $document->id,
        'jenis_bukti' => 'Nota Belanja Alat Tulis',
        'nominal' => 500000,
        'status_fisik' => 'Belum Diperiksa',
        'status_validasi_sbm' => 'Belum Divalidasi',
    ]);

    $response = $this->actingAs($this->financeStaff)
        ->post(route('dokumen-pengajuan.status.store', $document), [
            'tahap' => DocumentStatus::PerluRevisi->value,
            'posisi_berkas' => 'Pengusul',
            'catatan' => 'Kuitansi nomor 1 belum ada stempel basah toko.',
        ]);

    $response->assertSessionHasNoErrors();
    $document->refresh();
    expect($document->status_terkini)->toBe(DocumentStatus::PerluRevisi);
    expect($document->is_spj_revision)->toBeTrue();
});

test('applicant can upload SPJ receipts and resubmit directly to SPJ Diterima & Diverifikasi when in SPJ revision', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/8994',
        'nama_kegiatan' => 'Kegiatan Revisi SPJ',
        'jenis_anggaran' => 'BOPTN',
        'uraian' => 'Uraian pengajuan.',
        'tgl_pelaksanaan' => now()->subDays(10)->format('Y-m-d'),
        'total_usulan' => 20000000,
        'status_terkini' => DocumentStatus::PerluRevisi,
        'keputusan_pimpinan' => 'Disetujui',
    ]);

    StatusTracking::create([
        'dokumen_pengajuan_id' => $document->id,
        'user_id' => $this->financeStaff->id,
        'tahap' => DocumentStatus::Disetujui,
        'posisi_berkas' => 'Pelaksana Kegiatan / Pengusul',
        'catatan' => 'SK telah terbit.',
        'waktu_update' => now()->subDay(),
    ]);

    // Applicant can upload replacement receipt
    $responseBukti = $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.bukti-pengeluaran.store', $document), [
            'jenis_bukti' => 'Kuitansi Perbaikan Berstempel',
            'nominal' => 450000,
            'status_fisik' => 'Lengkap & Asli',
        ]);
    $responseBukti->assertSessionHasNoErrors();

    // Applicant resubmits to SPJ Diterima & Diverifikasi directly (no need to go back to Verifikasi Fakultas or SK)
    $responseStatus = $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.status.store', $document), [
            'tahap' => DocumentStatus::SpjDiverifikasi->value,
            'posisi_berkas' => 'Subbag Keuangan Fakultas',
            'catatan' => 'Kuitansi berstempel basah telah diunggah.',
        ]);
    $responseStatus->assertSessionHasNoErrors();

    $document->refresh();
    expect($document->status_terkini)->toBe(DocumentStatus::SpjDiverifikasi);
});

test('context-aware revision routing prevents inappropriate transitions', function () {
    // 1. Approved document in Perlu Revisi cannot go back to Verifikasi Fakultas
    $approvedDoc = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/8995',
        'nama_kegiatan' => 'Kegiatan Disetujui Dalam Revisi',
        'jenis_anggaran' => 'BOPTN',
        'uraian' => 'Uraian pengajuan.',
        'tgl_pelaksanaan' => now()->subDays(10)->format('Y-m-d'),
        'total_usulan' => 20000000,
        'status_terkini' => DocumentStatus::PerluRevisi,
        'keputusan_pimpinan' => 'Disetujui',
    ]);

    $res1 = $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.status.store', $approvedDoc), [
            'tahap' => DocumentStatus::VerifikasiFakultas->value,
            'posisi_berkas' => 'Subbag Keuangan Fakultas',
            'catatan' => 'Mencoba kembali ke verifikasi fakultas padahal sudah disetujui.',
        ]);
    $res1->assertSessionHasErrors('tahap');

    // 2. Unapproved proposal in Perlu Revisi cannot skip directly to SPJ Diterima
    $unapprovedDoc = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/8996',
        'nama_kegiatan' => 'Proposal Dalam Revisi Awal',
        'jenis_anggaran' => 'BOPTN',
        'uraian' => 'Uraian pengajuan.',
        'tgl_pelaksanaan' => now()->subDays(10)->format('Y-m-d'),
        'total_usulan' => 20000000,
        'status_terkini' => DocumentStatus::PerluRevisi,
    ]);

    $res2 = $this->actingAs($this->applicant)
        ->post(route('dokumen-pengajuan.status.store', $unapprovedDoc), [
            'tahap' => DocumentStatus::SpjDiverifikasi->value,
            'posisi_berkas' => 'Subbag Keuangan Fakultas',
            'catatan' => 'Mencoba lompat ke SPJ padahal belum disetujui.',
        ]);
    $res2->assertSessionHasErrors('tahap');
});

test('realisasi anggaran cleanly extracts plain catatan without exposing raw json or double encoding', function () {
    $document = DokumenPengajuan::create([
        'user_id' => $this->applicant->id,
        'nomor_pengajuan' => 'PROP/2026/8997',
        'nama_kegiatan' => 'Pengujian Catatan Realisasi SAKTI',
        'jenis_anggaran' => 'BOPTN',
        'uraian' => 'Uji parsing catatan rekapitulasi SPJ.',
        'tgl_pelaksanaan' => now()->subDays(2)->format('Y-m-d'),
        'total_usulan' => 5000000,
        'status_terkini' => DocumentStatus::DiprosesSakti,
    ]);

    // Save SAKTI payload with SP2D, account code, and plain note
    $this->actingAs($this->financeStaff)
        ->post(route('dokumen-pengajuan.realisasi-anggaran.store', $document), [
            'total_realisasi' => 4800000,
            'status_pencairan' => 'Dana Cair (SP2D Selesai)',
            'nomor_sp2d' => 'SP2D/2026/0411',
            'kategori_akun' => '521211 - Belanja Bahan',
            'catatan' => 'sadas',
            'draf_rekap_spj' => 'sadas',
        ])
        ->assertRedirect();

    $realisasi = RealisasiAnggaran::where('dokumen_pengajuan_id', $document->id)->firstOrFail();
    expect($realisasi->nomor_sp2d)->toBe('SP2D/2026/0411');
    expect($realisasi->kategori_akun)->toBe('521211 - Belanja Bahan');
    expect($realisasi->catatan)->toBe('sadas');

    // Empty catatan returns null instead of leaking raw JSON
    $this->actingAs($this->financeStaff)
        ->post(route('dokumen-pengajuan.realisasi-anggaran.store', $document), [
            'total_realisasi' => 4800000,
            'status_pencairan' => 'Dana Cair (SP2D Selesai)',
            'nomor_sp2d' => 'SP2D/2026/0411',
            'kategori_akun' => '521211 - Belanja Bahan',
            'catatan' => '',
            'draf_rekap_spj' => '{"nomor_sp2d":"SP2D/2026/0411","kategori_akun":"521211 - Belanja Bahan","catatan":""}',
        ])
        ->assertRedirect();

    $realisasi->refresh();
    expect($realisasi->catatan)->toBeNull();

    // Defensive unwrapping recovers plain text even from pre-existing nested JSON rows
    $realisasi->update([
        'draf_rekap_spj' => json_encode([
            'nomor_sp2d' => 'SP2D/2026/0411',
            'kategori_akun' => '521211 - Belanja Bahan',
            'catatan' => '{"nomor_sp2d":"SP2D\\/2026\\/0411","kategori_akun":"521211 - Belanja Bahan","catatan":"Catatan terselamatkan"}',
        ]),
    ]);
    $realisasi->refresh();
    expect($realisasi->catatan)->toBe('Catatan terselamatkan');
});

test('document status enum uses standardized Institut and Staf Keuangan terminology', function () {
    expect(DocumentStatus::MenungguSK->value)->toBe('Menunggu SK / Penetapan Institut');
    expect(DocumentStatus::MenungguSK->description())->toContain('institut');
    expect(DocumentStatus::MenungguSK->description())->not->toContain('universitas');
    expect(DocumentStatus::MenungguSK->defaultPosisiBerkas())->toBe('Biro Perencanaan & Keuangan Institut');

    expect(DocumentStatus::DiprosesSakti->updatedByDescription())->toBe('Staf Keuangan');
    expect(DocumentStatus::DiprosesSakti->defaultPosisiBerkas())->toBe('Staf Keuangan (Modul SAKTI)');

    expect(DocumentStatus::DanaCair->updatedByDescription())->toBe('Staf Keuangan');
    expect(DocumentStatus::DanaCair->defaultPosisiBerkas())->toBe('Selesai (Staf Keuangan)');

    foreach (DocumentStatus::stages() as $stage) {
        expect($stage['value'])->not->toContain('Universitas');
        expect($stage['updated_by'])->not->toContain('Operator SAKTI');
        expect($stage['updated_by'])->not->toContain('Bendahara Pengeluaran');
        expect($stage['default_posisi'])->not->toContain('Universitas');
        expect($stage['default_posisi'])->not->toContain('Operator SAKTI');
        expect($stage['default_posisi'])->not->toContain('Bendahara Pengeluaran');
    }
});

test('document pagination emits https links when force_https is enabled and serves page 2 cleanly', function () {
    for ($i = 1; $i <= 14; $i++) {
        DokumenPengajuan::create([
            'user_id' => $this->applicant->id,
            'nomor_pengajuan' => sprintf('PROP/2026/%04d', 7000 + $i),
            'nama_kegiatan' => "Kegiatan Pagination Uji {$i}",
            'jenis_anggaran' => 'BOPTN',
            'uraian' => 'Pengujian navigasi pagination lintas halaman.',
            'tgl_pelaksanaan' => now()->addDays($i)->format('Y-m-d'),
            'total_usulan' => 5000000,
            'status_terkini' => DocumentStatus::Diajukan,
        ]);
    }

    config()->set('app.force_https', true);
    app()->getProvider(\App\Providers\AppServiceProvider::class)->boot();

    $page1 = $this->actingAs($this->applicant)
        ->get(route('dokumen-pengajuan.index'));

    $page1->assertOk();
    $props1 = $page1->viewData('page')['props'];
    expect($props1['documents']['current_page'])->toBe(1);
    expect($props1['documents']['data'])->toHaveCount(10);
    expect($props1['documents']['next_page_url'])->toStartWith('https://');
    foreach ($props1['documents']['links'] as $link) {
        if ($link['url'] !== null) {
            expect($link['url'])->toStartWith('https://');
        }
    }

    $page2 = $this->actingAs($this->applicant)
        ->get('/dokumen-pengajuan?page=2');

    $page2->assertOk();
    $props2 = $page2->viewData('page')['props'];
    expect($props2['documents']['current_page'])->toBe(2);
    expect($props2['documents']['data'])->toHaveCount(4);
});




