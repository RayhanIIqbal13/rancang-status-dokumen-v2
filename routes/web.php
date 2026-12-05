<?php

use App\Enums\DocumentStatus;
use App\Enums\UserRole;
use App\Http\Controllers\BuktiPengeluaranController;
use App\Http\Controllers\DokumenPengajuanController;
use App\Http\Controllers\LaporanController;
use App\Http\Controllers\PenggunaController;
use App\Http\Controllers\RealisasiAnggaranController;
use App\Http\Controllers\StandarBiayaController;
use App\Http\Controllers\StatusTrackingController;
use App\Http\Controllers\VerifikasiDokumenController;
use App\Models\DokumenPengajuan;
use App\Models\StandarBiaya;
use App\Models\User;
use App\Services\DashboardAnalyticsService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Auth;
use Illuminate\Support\Facades\Route;
use Inertia\Inertia;

Route::get('/', function () {
    return Inertia::render('welcome');
})->name('home');

Route::middleware(['auth'])->group(function () {
    // 1. Dashboard SAK ITK
    Route::get('dashboard', function (Request $request) {
        $user = $request->user();
        $query = DokumenPengajuan::query()->accessibleBy($user);

        $recentDocuments = (clone $query)
            ->with(['user:id,name,unit', 'latestStatusTracking'])
            ->latest()
            ->limit(5)
            ->get();

        $actionRequired = (clone $query)
            ->whereIn('status_terkini', [
                DocumentStatus::Diajukan->value,
                DocumentStatus::VerifikasiFakultas->value,
                DocumentStatus::PerluRevisi->value,
            ])
            ->with(['user:id,name,unit', 'latestStatusTracking'])
            ->latest()
            ->limit(5)
            ->get();

        $recentDisbursements = (clone $query)
            ->where('status_terkini', DocumentStatus::DanaCair->value)
            ->with(['user:id,name,unit', 'realisasiAnggaran'])
            ->latest('updated_at')
            ->limit(4)
            ->get();

        $latestDisbursement = (clone $query)
            ->where('status_terkini', DocumentStatus::DanaCair->value)
            ->with(['user:id,name,unit', 'realisasiAnggaran'])
            ->latest('updated_at')
            ->first() ?? (clone $query)->with(['user:id,name,unit'])->latest('updated_at')->first();

        $stats = [
            'total_pengajuan' => (clone $query)->count(),
            'total_nominal' => (float) (clone $query)->sum('total_usulan'),
            'total_cair_nominal' => (float) (clone $query)->where('status_terkini', DocumentStatus::DanaCair->value)->sum('total_usulan'),
            'menunggu_verifikasi' => (clone $query)->whereIn('status_terkini', [
                DocumentStatus::Diajukan->value,
                DocumentStatus::VerifikasiFakultas->value,
            ])->count(),
            'perlu_revisi' => (clone $query)->where('status_terkini', DocumentStatus::PerluRevisi->value)->count(),
            'sedang_diproses' => (clone $query)->whereIn('status_terkini', [
                DocumentStatus::MenungguSK->value,
                DocumentStatus::SpjDiverifikasi->value,
                DocumentStatus::DiteruskanPPK->value,
                DocumentStatus::DiprosesSakti->value,
            ])->count(),
            'disetujui' => (clone $query)->where('status_terkini', DocumentStatus::Disetujui->value)->count(),
            'dana_cair' => (clone $query)->where('status_terkini', DocumentStatus::DanaCair->value)->count(),
        ];

        $analyticsService = app(DashboardAnalyticsService::class);
        $performanceChartData = $analyticsService->getPerformanceChartData($user, 90);

        return Inertia::render('dashboard', [
            'recentDocuments' => $recentDocuments,
            'actionRequired' => $actionRequired,
            'recentDisbursements' => $recentDisbursements,
            'latestDisbursement' => $latestDisbursement,
            'stats' => $stats,
            'performanceChartData' => $performanceChartData,
        ]);
    })->name('dashboard');

    // 2. Pengajuan Dokumen
    Route::resource('dokumen-pengajuan', DokumenPengajuanController::class)
        ->parameters(['dokumen-pengajuan' => 'dokumenPengajuan'])
        ->except(['edit', 'update']);

    // Proposal & RAB document preview & download routes
    Route::get('dokumen-pengajuan/{dokumenPengajuan}/proposal/view', [DokumenPengajuanController::class, 'viewProposal'])
        ->name('dokumen-pengajuan.proposal.view');
    Route::get('dokumen-pengajuan/{dokumenPengajuan}/proposal/download', [DokumenPengajuanController::class, 'downloadProposal'])
        ->name('dokumen-pengajuan.proposal.download');

    // Dokumen Pendukung (Poster, Undangan, Detail Kegiatan) preview & download routes
    Route::get('dokumen-pengajuan/{dokumenPengajuan}/pendukung/view', [DokumenPengajuanController::class, 'viewPendukung'])
        ->name('dokumen-pengajuan.pendukung.view');
    Route::get('dokumen-pengajuan/{dokumenPengajuan}/pendukung/download', [DokumenPengajuanController::class, 'downloadPendukung'])
        ->name('dokumen-pengajuan.pendukung.download');

    // Status Tracking update action
    Route::post('dokumen-pengajuan/{dokumenPengajuan}/status', [StatusTrackingController::class, 'store'])
        ->name('dokumen-pengajuan.status.store');

    // Role Pimpinan Review & Decision action
    Route::post('dokumen-pengajuan/{dokumenPengajuan}/review-pimpinan', [DokumenPengajuanController::class, 'reviewPimpinan'])
        ->name('dokumen-pengajuan.review-pimpinan');

    // Demo Account Quick Switcher (Live Role Presentation Switcher)
    Route::post('demo-switch-user', function (Request $request) {
        $validated = $request->validate([
            'role' => ['nullable', 'string', 'in:mahasiswa,pengusul,tendik,staf_keuangan,admin,pimpinan'],
            'email' => ['nullable', 'email'],
        ]);

        $query = User::query();

        if (! empty($validated['email'])) {
            $user = $query->where('email', $validated['email'])->first();
            if (! $user && in_array($validated['email'], ['10231080@student.itk.ac.id', 'mahasiswa@itk.ac.id'])) {
                $user = User::where('email', '10231080@student.itk.ac.id')
                    ->orWhere('email', 'mahasiswa@itk.ac.id')
                    ->first();
            }
        } else {
            $roleKey = match ($validated['role'] ?? 'pengusul') {
                'mahasiswa', 'pengusul' => UserRole::Pengusul,
                'tendik', 'staf_keuangan' => UserRole::StafKeuangan,
                'pimpinan' => UserRole::Pimpinan,
                'admin' => UserRole::Admin,
                default => UserRole::Pengusul,
            };
            $user = $query->where('role', $roleKey)->first();
        }

        if ($user) {
            Auth::login($user);

            return back()->with('success', "Beralih peran ke: {$user->name} ({$user->role->label()}).");
        }

        return back()->with('error', 'Akun demo untuk peran tersebut tidak ditemukan.');
    })->name('demo.switch-user');

    // Bukti Pengeluaran & Realisasi sub-actions
    Route::post('dokumen-pengajuan/{dokumenPengajuan}/bukti-pengeluaran', [BuktiPengeluaranController::class, 'store'])
        ->name('dokumen-pengajuan.bukti-pengeluaran.store');

    Route::get('dokumen-pengajuan/{dokumenPengajuan}/bukti-pengeluaran/{buktiPengeluaran}/view', [BuktiPengeluaranController::class, 'viewFile'])
        ->name('dokumen-pengajuan.bukti-pengeluaran.view');

    Route::delete('dokumen-pengajuan/{dokumenPengajuan}/bukti-pengeluaran/{buktiPengeluaran}', [BuktiPengeluaranController::class, 'destroy'])
        ->name('dokumen-pengajuan.bukti-pengeluaran.destroy');

    Route::post('dokumen-pengajuan/{dokumenPengajuan}/realisasi-anggaran', [RealisasiAnggaranController::class, 'store'])
        ->name('dokumen-pengajuan.realisasi-anggaran.store');

    // 3. Status Tracking Dedicated Audit Trail Page
    Route::get('status-tracking', [StatusTrackingController::class, 'index'])->name('status-tracking.index');
    Route::get('status-tracking/{dokumenPengajuan}', [StatusTrackingController::class, 'show'])->name('status-tracking.show');

    // 4. Verifikasi Dokumen (Merged into Dokumen Pengajuan Tab)
    Route::get('verifikasi-dokumen', fn () => redirect()->route('dokumen-pengajuan.index', ['tab' => 'verifikasi']))->name('verifikasi-dokumen.index');

    // 5. Realisasi Anggaran (Merged into Laporan Keuangan Tab)
    Route::get('realisasi-anggaran', fn () => redirect()->route('laporan.index', ['tab' => 'realisasi']))->name('realisasi-anggaran.index');

    // 6. Bukti Pengeluaran (Merged into Laporan Keuangan Tab)
    Route::get('bukti-pengeluaran', fn () => redirect()->route('laporan.index', ['tab' => 'bukti']))->name('bukti-pengeluaran.index');

    // 7. Standar Biaya Masukan (SBM)
    Route::get('standar-biaya', [StandarBiayaController::class, 'index'])->name('standar-biaya.index');
    Route::post('standar-biaya', [StandarBiayaController::class, 'store'])->name('standar-biaya.store');
    Route::put('standar-biaya/{standarBiaya}', [StandarBiayaController::class, 'update'])->name('standar-biaya.update');
    Route::delete('standar-biaya/{standarBiaya}', [StandarBiayaController::class, 'destroy'])->name('standar-biaya.destroy');

    // 8. Users / Pengguna
    Route::get('pengguna', [PenggunaController::class, 'index'])->name('pengguna.index');
    Route::post('pengguna', [PenggunaController::class, 'store'])->name('pengguna.store');
    Route::put('pengguna/{user}', [PenggunaController::class, 'update'])->name('pengguna.update');
    Route::delete('pengguna/{user}', [PenggunaController::class, 'destroy'])->name('pengguna.destroy');

    // 9. Reports / Laporan
    Route::get('laporan', [LaporanController::class, 'index'])->name('laporan.index');

    // 10. Pagu & Pengeluaran Anggaran Unit
    Route::get('pagu-unit', [\App\Http\Controllers\PaguUnitController::class, 'index'])->name('pagu-unit.index');
    Route::post('pagu-unit', [\App\Http\Controllers\PaguUnitController::class, 'store'])->name('pagu-unit.store');

    // 11. Global Search API for Command Palette
    Route::get('api/search', function (Request $request) {
        $q = trim((string) $request->input('q', ''));
        $user = $request->user();

        $documentsQuery = DokumenPengajuan::query()
            ->accessibleBy($user)
            ->with(['user:id,name,unit']);

        if ($q !== '') {
            $documentsQuery->search($q);
        }

        $documents = $documentsQuery->latest()->limit(8)->get([
            'id',
            'nomor_pengajuan',
            'nama_kegiatan',
            'jenis_anggaran',
            'total_usulan',
            'status_terkini',
            'user_id',
        ])->map(function ($doc) {
            return [
                'id' => $doc->id,
                'nomor_pengajuan' => $doc->nomor_pengajuan,
                'nama_kegiatan' => $doc->nama_kegiatan,
                'jenis_anggaran' => $doc->jenis_anggaran,
                'total_usulan' => (float) $doc->total_usulan,
                'status_terkini' => $doc->status_terkini->value ?? (string) $doc->status_terkini,
                'user_name' => $doc->user->name ?? null,
                'url' => route('status-tracking.show', $doc->id),
            ];
        });

        $sbmQuery = StandarBiaya::query();
        if ($q !== '') {
            $sbmQuery->where(function ($sq) use ($q) {
                $sq->where('uraian_belanja', 'like', "%{$q}%")
                    ->orWhere('kategori', 'like', "%{$q}%");
            });
        }
        $sbm = $sbmQuery->orderBy('kategori')->limit(8)->get([
            'id',
            'kategori',
            'uraian_belanja',
            'satuan',
            'batas_tarif',
            'tahun',
        ])->map(function ($item) {
            return [
                'id' => $item->id,
                'kategori' => $item->kategori,
                'uraian_belanja' => $item->uraian_belanja,
                'satuan' => $item->satuan,
                'batas_tarif' => (float) $item->batas_tarif,
                'tahun' => $item->tahun,
                'url' => route('standar-biaya.index'),
            ];
        });

        return response()->json([
            'documents' => $documents,
            'sbm' => $sbm,
        ]);
    })->name('api.search');
});

require __DIR__.'/settings.php';
require __DIR__.'/auth.php';
