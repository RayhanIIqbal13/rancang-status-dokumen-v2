<?php

namespace App\Http\Controllers;

use App\Enums\DocumentStatus;
use App\Http\Requests\UpdateStatusTrackingRequest;
use App\Models\DokumenPengajuan;
use App\Models\StatusTracking;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Validation\ValidationException;
use Inertia\Inertia;
use Inertia\Response;

class StatusTrackingController extends Controller
{
    /**
     * Display a listing of all status tracking audit trail entries and active document tracker.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();

        // Accessible documents for selector
        $accessibleDocuments = DokumenPengajuan::query()
            ->accessibleBy($user)
            ->with('user:id,name,unit,nip_nim')
            ->latest('updated_at')
            ->get(['id', 'user_id', 'nomor_pengajuan', 'nama_kegiatan', 'jenis_anggaran', 'total_usulan', 'status_terkini', 'created_at', 'updated_at']);

        // Determine which document to track
        $selectedDocId = $request->query('dokumen_id');
        $activeDocument = null;

        if ($selectedDocId) {
            $activeDocument = DokumenPengajuan::query()
                ->where('id', $selectedDocId)
                ->accessibleBy($user)
                ->with([
                    'user:id,name,unit,nip_nim,email',
                    'statusTrackings' => fn ($q) => $q->with('user:id,name,role,unit')->orderBy('waktu_update', 'asc'),
                    'realisasiAnggaran',
                    'buktiPengeluarans.standarBiaya',
                ])
                ->first();
        }

        if (! $activeDocument && $accessibleDocuments->isNotEmpty()) {
            $firstDoc = $accessibleDocuments->first();
            $activeDocument = DokumenPengajuan::query()
                ->where('id', $firstDoc->id)
                ->with([
                    'user:id,name,unit,nip_nim,email',
                    'statusTrackings' => fn ($q) => $q->with('user:id,name,role,unit')->orderBy('waktu_update', 'asc'),
                    'realisasiAnggaran',
                    'buktiPengeluarans.standarBiaya',
                ])
                ->first();
        }

        // Global / Filtered Audit Trail Query
        $query = StatusTracking::query()
            ->with([
                'user:id,name,role,unit',
                'dokumenPengajuan' => function ($q) {
                    $q->select('id', 'user_id', 'nomor_pengajuan', 'nama_kegiatan', 'jenis_anggaran', 'status_terkini', 'total_usulan')
                        ->with('user:id,name,unit');
                },
            ])
            ->whereHas('dokumenPengajuan', function ($q) use ($user) {
                $q->accessibleBy($user);
            })
            ->latest('waktu_update');

        if ($request->filled('status') && $request->query('status') !== 'all') {
            $query->where('tahap', $request->query('status'));
        }

        if ($request->filled('search')) {
            $search = $request->query('search');
            $query->where(function ($q) use ($search) {
                $q->where('posisi_berkas', 'like', "%{$search}%")
                    ->orWhere('catatan', 'like', "%{$search}%")
                    ->orWhereHas('dokumenPengajuan', function ($docQ) use ($search) {
                        $docQ->where('nomor_pengajuan', 'like', "%{$search}%")
                            ->orWhere('nama_kegiatan', 'like', "%{$search}%");
                    })
                    ->orWhereHas('user', function ($uQ) use ($search) {
                        $uQ->where('name', 'like', "%{$search}%");
                    });
            });
        }

        $trackings = $query->paginate(15)->withQueryString();

        return Inertia::render('status-tracking/index', [
            'activeDocument' => $activeDocument,
            'accessibleDocuments' => $accessibleDocuments,
            'trackings' => $trackings,
            'filters' => [
                'search' => $request->query('search', ''),
                'status' => $request->query('status', 'all'),
                'dokumen_id' => $activeDocument ? (string) $activeDocument->id : '',
            ],
            'stages' => DocumentStatus::stages(),
        ]);
    }

    /**
     * Show tracking for a specific document.
     */
    public function show(DokumenPengajuan $dokumenPengajuan, Request $request): RedirectResponse
    {
        $this->authorize('view', $dokumenPengajuan);

        return redirect()->route('status-tracking.index', ['dokumen_id' => $dokumenPengajuan->id]);
    }

    /**
     * Store a new status tracking entry for a document.
     */
    public function store(DokumenPengajuan $dokumenPengajuan, UpdateStatusTrackingRequest $request): RedirectResponse
    {
        $this->authorize('updateStatus', $dokumenPengajuan);

        $user = $request->user();
        $validated = $request->validated();
        $targetStatus = DocumentStatus::from($validated['tahap']);

        // A rejected document is permanently terminal - cannot transition to anything
        if ($dokumenPengajuan->status_terkini === DocumentStatus::Ditolak) {
            throw ValidationException::withMessages([
                'tahap' => 'Dokumen ini telah ditolak oleh Pimpinan dan berstatus final. Dokumen yang ditolak tidak dapat diubah atau direvisi kembali.',
            ]);
        }

        // Check if the user's role is permitted to perform this transition
        if (! $user->role->canTransitionTo($targetStatus)) {
            $msg = $targetStatus === DocumentStatus::Disetujui
                ? 'Tahap persetujuan kegiatan (Disetujui, Kegiatan Berjalan) hanya dapat dilakukan oleh Pimpinan (Wakil Dekan II / Dekan).'
                : ($targetStatus === DocumentStatus::Ditolak
                    ? 'Penolakan usulan kegiatan hanya dapat dilakukan oleh Pimpinan (Wakil Dekan II / Dekan).'
                    : "Peran Anda ({$user->role->label()}) tidak memiliki wewenang untuk mengubah status menjadi '{$targetStatus->label()}'.");

            throw ValidationException::withMessages([
                'tahap' => $msg,
            ]);
        }

        // Sequential transition check (prevent skipping stages, unless admin override)
        if ($user->role !== \App\Enums\UserRole::Admin && ! $dokumenPengajuan->status_terkini->canTransitionSequentiallyTo($targetStatus)) {
            throw ValidationException::withMessages([
                'tahap' => "Transisi status tidak valid. Dokumen dengan status '{$dokumenPengajuan->status_terkini->label()}' tidak dapat langsung diubah menjadi '{$targetStatus->label()}'. Alur verifikasi harus berurutan.",
            ]);
        }

        // Context-aware revision routing check (prevent mixing proposal revision with SPJ receipt revision)
        if ($dokumenPengajuan->status_terkini === DocumentStatus::PerluRevisi && $user->role !== \App\Enums\UserRole::Admin) {
            if ($targetStatus === DocumentStatus::SpjDiverifikasi && ! $dokumenPengajuan->has_been_approved) {
                throw ValidationException::withMessages([
                    'tahap' => 'Dokumen belum melalui tahap penetapan SK Pimpinan, sehingga revisi usulan harus ditujukan ke Verifikasi Fakultas.',
                ]);
            }

            if ($targetStatus === DocumentStatus::VerifikasiFakultas && $dokumenPengajuan->has_been_approved) {
                throw ValidationException::withMessages([
                    'tahap' => 'Kegiatan telah disetujui sebelumnya. Perbaikan kuitansi/bukti belanja harus diteruskan ke SPJ Diterima & Diverifikasi.',
                ]);
            }
        }

        // Strict SPJ proof check:
        // Transitioning to SPJ Diterima & Diverifikasi, Diteruskan ke PPK, Diproses di SAKTI, or Dana Cair
        // strictly requires that the applicant has uploaded at least 1 bukti pengeluaran.
        if (in_array($targetStatus, [
            DocumentStatus::SpjDiverifikasi,
            DocumentStatus::DiteruskanPPK,
            DocumentStatus::DiprosesSakti,
            DocumentStatus::DanaCair,
        ], true)) {
            $countBukti = $dokumenPengajuan->buktiPengeluarans()->count();
            if ($countBukti === 0) {
                $pesan = match ($targetStatus) {
                    DocumentStatus::SpjDiverifikasi => 'Pengusul wajib mengunggah minimal 1 berkas bukti pengeluaran (kuitansi/nota belanja) yang sah sebelum menyerahkan berkas SPJ ke Subbag Keuangan.',
                    DocumentStatus::DiteruskanPPK => 'Berkas tidak dapat diteruskan ke PPK karena belum ada berkas bukti pengeluaran / kuitansi SPJ yang diunggah oleh pengusul.',
                    default => "Berkas tidak dapat diproses ke status '{$targetStatus->label()}' karena belum terdapat bukti pengeluaran / kuitansi SPJ yang diunggah.",
                };

                throw ValidationException::withMessages([
                    'tahap' => $pesan,
                ]);
            }
        }

        // Strict SAKTI Realization check:
        // Transitioning to Dana Cair strictly requires that the finance staff has recorded
        // the SAKTI Realisasi Anggaran (including SP2D number and positive realized amount).
        if ($targetStatus === DocumentStatus::DanaCair) {
            $realisasi = $dokumenPengajuan->realisasiAnggaran;
            $hasNomorSp2d = ! empty($realisasi?->nomor_sp2d);
            $hasNominal = $realisasi && (float) $realisasi->total_realisasi > 0;

            if (! $realisasi || ! $hasNomorSp2d || ! $hasNominal) {
                throw ValidationException::withMessages([
                    'tahap' => 'Status tidak dapat diubah menjadi "Dana Cair" karena data Pencatatan Realisasi Anggaran & Modul SAKTI (Nomor SP2D dan Total Realisasi Riil) belum dicatat oleh staf keuangan. Sesuai SOP, staf wajib merekam data realisasi SAKTI pada tab "Realisasi & SAKTI" terlebih dahulu sebelum mencairkan dana.',
                ]);
            }
        }

        DB::transaction(function () use ($dokumenPengajuan, $user, $targetStatus, $validated, $request) {
            // Handle file re-upload if revision includes updated proposal document
            if ($request->hasFile('file_proposal')) {
                // Delete previous file if exists
                if ($dokumenPengajuan->file_proposal) {
                    Storage::disk('public')->delete($dokumenPengajuan->file_proposal);
                }
                $newPath = $request->file('file_proposal')->store('proposals', 'public');
                $dokumenPengajuan->file_proposal = $newPath;
            }

            if ($request->hasFile('file_pendukung')) {
                if ($dokumenPengajuan->file_pendukung) {
                    Storage::disk('public')->delete($dokumenPengajuan->file_pendukung);
                }
                $newPendukungPath = $request->file('file_pendukung')->store('pendukung', 'public');
                $dokumenPengajuan->file_pendukung = $newPendukungPath;
            }

            StatusTracking::create([
                'dokumen_pengajuan_id' => $dokumenPengajuan->id,
                'user_id' => $user->id,
                'tahap' => $targetStatus,
                'posisi_berkas' => $validated['posisi_berkas'],
                'catatan' => $validated['catatan'] ?? null,
                'waktu_update' => now(),
            ]);

            $dokumenPengajuan->status_terkini = $targetStatus;
            $dokumenPengajuan->save();
        });

        return back()->with('success', "Status dokumen berhasil diperbarui menjadi: {$targetStatus->label()}.");
    }
}
