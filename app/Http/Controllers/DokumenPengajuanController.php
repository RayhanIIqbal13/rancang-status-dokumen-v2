<?php

namespace App\Http\Controllers;

use App\Enums\DocumentStatus;
use App\Http\Requests\StoreDokumenPengajuanRequest;
use App\Models\DokumenPengajuan;
use App\Models\StandarBiaya;
use App\Models\StatusTracking;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class DokumenPengajuanController extends Controller
{
    /**
     * Display a listing of documents.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();

        $query = DokumenPengajuan::query()
            ->accessibleBy($user)
            ->with([
                'user:id,name,email,unit,role',
                'latestStatusTracking',
            ])
            ->search($request->query('search'))
            ->withStatus($request->query('status'))
            ->withUnit($request->query('unit'))
            ->latest();

        $documents = $query->paginate(10)->withQueryString();

        // Calculate statistics for dashboard summary cards
        $statsBase = DokumenPengajuan::query()->accessibleBy($user);

        $stats = [
            'total' => (clone $statsBase)->count(),
            'diajukan' => (clone $statsBase)->where('status_terkini', DocumentStatus::Diajukan->value)->count(),
            'verifikasi' => (clone $statsBase)->whereIn('status_terkini', [
                DocumentStatus::VerifikasiFakultas->value,
                DocumentStatus::MenungguSK->value,
            ])->count(),
            'perlu_revisi' => (clone $statsBase)->where('status_terkini', DocumentStatus::PerluRevisi->value)->count(),
            'disetujui' => (clone $statsBase)->where('status_terkini', DocumentStatus::Disetujui->value)->count(),
            'spj_sakti' => (clone $statsBase)->whereIn('status_terkini', [
                DocumentStatus::SpjDiverifikasi->value,
                DocumentStatus::DiteruskanPPK->value,
                DocumentStatus::DiprosesSakti->value,
            ])->count(),
            'dana_cair' => (clone $statsBase)->where('status_terkini', DocumentStatus::DanaCair->value)->count(),
            'ditolak' => (clone $statsBase)->where('status_terkini', DocumentStatus::Ditolak->value)->count(),
        ];

        // Verifikasi Dokumen queue (for finance staff, pimpinan/dekan, and admin - not for pengusul)
        $canVerify = $user->isStafKeuangan() || $user->isPimpinan() || $user->isAdmin();
        $verifikasiDocuments = null;
        $verifikasiStats = null;

        if ($canVerify) {
            $verifikasiQuery = DokumenPengajuan::query()
                ->with([
                    'user:id,name,email,unit,nip_nim',
                    'latestStatusTracking',
                    'buktiPengeluarans.standarBiaya',
                ])
                ->latest();

            if ($request->filled('v_status') && $request->query('v_status') !== 'all') {
                $vStatus = $request->query('v_status');
                if ($vStatus === 'disetujui' || $vStatus === DocumentStatus::Disetujui->value) {
                    $verifikasiQuery->where('status_terkini', DocumentStatus::Disetujui->value);
                } elseif ($vStatus === 'sudah_diverifikasi') {
                    $verifikasiQuery->whereIn('status_terkini', [
                        DocumentStatus::Disetujui->value,
                        DocumentStatus::DiteruskanPPK->value,
                        DocumentStatus::DiprosesSakti->value,
                        DocumentStatus::DanaCair->value,
                    ]);
                } elseif ($vStatus === 'menunggu_verifikasi' || $vStatus === DocumentStatus::VerifikasiFakultas->value) {
                    $verifikasiQuery->whereIn('status_terkini', [
                        DocumentStatus::VerifikasiFakultas->value,
                        DocumentStatus::Diajukan->value,
                    ]);
                } elseif ($vStatus === 'menunggu_sk' || $vStatus === DocumentStatus::MenungguSK->value) {
                    $verifikasiQuery->where('status_terkini', DocumentStatus::MenungguSK->value);
                } elseif ($vStatus === 'ditolak' || $vStatus === DocumentStatus::Ditolak->value) {
                    $verifikasiQuery->where('status_terkini', DocumentStatus::Ditolak->value);
                } else {
                    $verifikasiQuery->where('status_terkini', $vStatus);
                }
            }

            if ($request->filled('v_search')) {
                $verifikasiQuery->search($request->query('v_search'));
            }

            $verifikasiDocuments = $verifikasiQuery->paginate(12, ['*'], 'v_page')->withQueryString();

            $verifikasiStats = [
                'total_queue' => DokumenPengajuan::whereIn('status_terkini', [
                    DocumentStatus::Diajukan->value,
                    DocumentStatus::VerifikasiFakultas->value,
                    DocumentStatus::PerluRevisi->value,
                    DocumentStatus::MenungguSK->value,
                    DocumentStatus::Disetujui->value,
                    DocumentStatus::SpjDiverifikasi->value,
                    DocumentStatus::DiteruskanPPK->value,
                    DocumentStatus::DiprosesSakti->value,
                ])->count(),
                'total_semua' => DokumenPengajuan::count(),
                'menunggu_verifikasi' => DokumenPengajuan::whereIn('status_terkini', [
                    DocumentStatus::VerifikasiFakultas->value,
                    DocumentStatus::Diajukan->value,
                ])->count(),
                'disetujui' => DokumenPengajuan::where('status_terkini', DocumentStatus::Disetujui->value)->count(),
                'sudah_diverifikasi' => DokumenPengajuan::whereIn('status_terkini', [
                    DocumentStatus::Disetujui->value,
                    DocumentStatus::DiteruskanPPK->value,
                    DocumentStatus::DiprosesSakti->value,
                    DocumentStatus::DanaCair->value,
                ])->count(),
                'perlu_revisi' => DokumenPengajuan::where('status_terkini', DocumentStatus::PerluRevisi->value)->count(),
                'menunggu_sk' => DokumenPengajuan::where('status_terkini', DocumentStatus::MenungguSK->value)->count(),
                'spj_masuk' => DokumenPengajuan::where('status_terkini', DocumentStatus::SpjDiverifikasi->value)->count(),
                'dana_cair' => DokumenPengajuan::where('status_terkini', DocumentStatus::DanaCair->value)->count(),
                'ditolak' => DokumenPengajuan::where('status_terkini', DocumentStatus::Ditolak->value)->count(),
            ];
        }

        $activeTab = ($user->isPimpinan() || $user->isStafKeuangan()) ? 'verifikasi' : ($canVerify ? $request->query('tab', 'pengajuan') : 'pengajuan');

        return Inertia::render('dokumen/index', [
            'documents' => $documents,
            'filters' => [
                'search' => $request->query('search', ''),
                'status' => $request->query('status', 'all'),
                'unit' => $request->query('unit', 'all'),
                'tab' => $activeTab,
                'v_search' => $request->query('v_search', ''),
                'v_status' => $request->query('v_status', 'all'),
            ],
            'unitsList' => DokumenPengajuan::UNITS,
            'stats' => $stats,
            'verifikasiDocuments' => $verifikasiDocuments,
            'verifikasiStats' => $verifikasiStats,
            'standarBiayaList' => StandarBiaya::orderBy('kategori')->get(),
            'stages' => DocumentStatus::stages(),
        ]);
    }

    /**
     * Show the form for creating a new document submission.
     */
    public function create(): Response
    {
        $this->authorize('create', DokumenPengajuan::class);

        return Inertia::render('dokumen/create', [
            'unitsList' => DokumenPengajuan::UNITS,
            'ikuList' => DokumenPengajuan::IKU_LIST,
            'budgetTypes' => DokumenPengajuan::UNITS,
            'standarBiayaList' => StandarBiaya::orderBy('kategori')->orderBy('uraian_belanja')->get(),
        ]);
    }

    /**
     * Store a newly created document and record the initial "Diajukan" status tracking.
     */
    public function store(StoreDokumenPengajuanRequest $request): RedirectResponse
    {
        $this->authorize('create', DokumenPengajuan::class);

        $validated = $request->validated();
        $user = $request->user();

        $filePath = null;
        if ($request->hasFile('file_proposal')) {
            $filePath = $request->file('file_proposal')->store('proposals', 'public');
        }

        $filePendukungPath = null;
        if ($request->hasFile('file_pendukung')) {
            $filePendukungPath = $request->file('file_pendukung')->store('pendukung', 'public');
        }

        $rabItems = $request->input('rab_items');
        if (is_string($rabItems)) {
            $rabItems = json_decode($rabItems, true);
        }

        $maxAttempts = 5;
        $attempt = 0;
        $document = null;

        while ($attempt < $maxAttempts && ! $document) {
            $attempt++;
            try {
                $document = DB::transaction(function () use ($user, $validated, $filePath, $filePendukungPath, $rabItems) {
                    $nomorPengajuan = DokumenPengajuan::generateNextNomorPengajuan();

                    $doc = DokumenPengajuan::create([
                        'user_id' => $user->id,
                        'nomor_pengajuan' => $nomorPengajuan,
                        'nama_kegiatan' => $validated['nama_kegiatan'],
                        'unit_pengusul' => $validated['unit_pengusul'],
                        'jenis_anggaran' => $validated['jenis_anggaran'] ?? ('Pagu ' . $validated['unit_pengusul']),
                        'kode_akun' => $validated['kode_akun'] ?? null,
                        'iku_target' => $validated['iku_target'] ?? null,
                        'uraian' => $validated['uraian'],
                        'tgl_pelaksanaan' => $validated['tgl_pelaksanaan'],
                        'total_usulan' => $validated['total_usulan'],
                        'rab_items' => $rabItems,
                        'file_proposal' => $filePath,
                        'file_pendukung' => $filePendukungPath,
                        'status_terkini' => DocumentStatus::Diajukan,
                    ]);

                    // Stage 1: Submitted (Diajukan) - Updated by: Sistem (otomatis)
                    StatusTracking::create([
                        'dokumen_pengajuan_id' => $doc->id,
                        'user_id' => null, // Sistem (otomatis)
                        'tahap' => DocumentStatus::Diajukan,
                        'posisi_berkas' => DocumentStatus::Diajukan->defaultPosisiBerkas(),
                        'catatan' => DocumentStatus::Diajukan->description(),
                        'waktu_update' => now(),
                    ]);

                    return $doc;
                });
            } catch (UniqueConstraintViolationException $e) {
                if ($attempt >= $maxAttempts) {
                    throw $e;
                }
            }
        }

        return redirect()->route('dokumen-pengajuan.show', $document)
            ->with('success', 'Dokumen pengajuan berhasil dikirim. Status saat ini: Diajukan (Sistem otomatis).');
    }

    /**
     * Display the specified document, its status tracking timeline, and financial details.
     */
    public function show(DokumenPengajuan $dokumenPengajuan, Request $request): Response
    {
        $this->authorize('view', $dokumenPengajuan);

        $dokumenPengajuan->load([
            'user:id,name,email,unit,nip_nim,role',
            'statusTimeline.user:id,name,role,unit',
            'latestStatusTracking',
            'buktiPengeluarans.standarBiaya',
            'realisasiAnggaran',
        ]);

        $standarBiayaList = StandarBiaya::query()
            ->orderBy('kategori')
            ->orderBy('uraian_belanja')
            ->get();

        $canUpdateStatus = $request->user()->can('updateStatus', $dokumenPengajuan);
        $canDelete = $request->user()->can('delete', $dokumenPengajuan);

        return Inertia::render('dokumen/show', [
            'document' => $dokumenPengajuan,
            'stages' => DocumentStatus::stages(),
            'standarBiayaList' => $standarBiayaList,
            'canUpdateStatus' => $canUpdateStatus,
            'canDelete' => $canDelete,
        ]);
    }

    /**
     * Remove the specified document from storage.
     */
    public function destroy(DokumenPengajuan $dokumenPengajuan): RedirectResponse
    {
        $this->authorize('delete', $dokumenPengajuan);

        if ($dokumenPengajuan->file_proposal && Storage::disk('public')->exists($dokumenPengajuan->file_proposal)) {
            Storage::disk('public')->delete($dokumenPengajuan->file_proposal);
        }

        if ($dokumenPengajuan->file_pendukung && Storage::disk('public')->exists($dokumenPengajuan->file_pendukung)) {
            Storage::disk('public')->delete($dokumenPengajuan->file_pendukung);
        }

        $nomorPengajuan = $dokumenPengajuan->nomor_pengajuan;
        $dokumenPengajuan->delete();

        return redirect()->route('dokumen-pengajuan.index')
            ->with('success', "Dokumen pengajuan {$nomorPengajuan} berhasil dihapus.");
    }

    /**
     * View/stream the uploaded proposal & RAB document inline in browser.
     */
    public function viewProposal(DokumenPengajuan $dokumenPengajuan)
    {
        $this->authorize('view', $dokumenPengajuan);

        if (! $dokumenPengajuan->file_proposal || ! Storage::disk('public')->exists($dokumenPengajuan->file_proposal)) {
            abort(404, 'Berkas proposal tidak ditemukan.');
        }

        $fullPath = Storage::disk('public')->path($dokumenPengajuan->file_proposal);
        $mime = Storage::disk('public')->mimeType($dokumenPengajuan->file_proposal) ?? 'application/pdf';
        $safeFileName = preg_replace('/[^a-zA-Z0-9_\.-]/', '_', $dokumenPengajuan->nomor_pengajuan).'_Proposal_RAB.pdf';

        return response()->file($fullPath, [
            'Content-Type' => $mime,
            'Content-Disposition' => 'inline; filename="'.$safeFileName.'"',
        ]);
    }

    /**
     * Download the uploaded proposal & RAB document.
     */
    public function downloadProposal(DokumenPengajuan $dokumenPengajuan)
    {
        $this->authorize('view', $dokumenPengajuan);

        if (! $dokumenPengajuan->file_proposal || ! Storage::disk('public')->exists($dokumenPengajuan->file_proposal)) {
            abort(404, 'Berkas proposal tidak ditemukan.');
        }

        $safeFileName = preg_replace('/[^a-zA-Z0-9_\.-]/', '_', $dokumenPengajuan->nomor_pengajuan).'_Proposal_RAB.pdf';

        return Storage::disk('public')->download($dokumenPengajuan->file_proposal, $safeFileName);
    }

    /**
     * View/stream the uploaded supporting document (poster, undangan, dll) inline in browser.
     */
    public function viewPendukung(DokumenPengajuan $dokumenPengajuan)
    {
        $this->authorize('view', $dokumenPengajuan);

        if (! $dokumenPengajuan->file_pendukung || ! Storage::disk('public')->exists($dokumenPengajuan->file_pendukung)) {
            abort(404, 'Berkas dokumen pendukung tidak ditemukan.');
        }

        $fullPath = Storage::disk('public')->path($dokumenPengajuan->file_pendukung);
        $mime = Storage::disk('public')->mimeType($dokumenPengajuan->file_pendukung) ?? 'application/pdf';
        $ext = pathinfo($fullPath, PATHINFO_EXTENSION);
        $safeFileName = preg_replace('/[^a-zA-Z0-9_\.-]/', '_', $dokumenPengajuan->nomor_pengajuan).'_Dokumen_Pendukung.'.$ext;

        return response()->file($fullPath, [
            'Content-Type' => $mime,
            'Content-Disposition' => 'inline; filename="'.$safeFileName.'"',
        ]);
    }

    /**
     * Download the uploaded supporting document.
     */
    public function downloadPendukung(DokumenPengajuan $dokumenPengajuan)
    {
        $this->authorize('view', $dokumenPengajuan);

        if (! $dokumenPengajuan->file_pendukung || ! Storage::disk('public')->exists($dokumenPengajuan->file_pendukung)) {
            abort(404, 'Berkas dokumen pendukung tidak ditemukan.');
        }

        $ext = pathinfo($dokumenPengajuan->file_pendukung, PATHINFO_EXTENSION);
        $safeFileName = preg_replace('/[^a-zA-Z0-9_\.-]/', '_', $dokumenPengajuan->nomor_pengajuan).'_Dokumen_Pendukung.'.$ext;

        return Storage::disk('public')->download($dokumenPengajuan->file_pendukung, $safeFileName);
    }

    /**
     * Role Pimpinan (Wakil Dekan / Dekan) Decision Review & Approval.
     */
    public function reviewPimpinan(DokumenPengajuan $dokumenPengajuan, Request $request): RedirectResponse
    {
        $user = $request->user();
        if (! $user->isPimpinan() && ! $user->isAdmin()) {
            abort(403, 'Hanya Pimpinan (Wakil Dekan / Dekan) yang berhak memberikan keputusan perizinan kegiatan.');
        }

        if ($dokumenPengajuan->status_terkini === DocumentStatus::Ditolak) {
            return back()->with('error', 'Dokumen ini telah ditolak secara final dan tidak dapat diubah kembali.');
        }

        if ($dokumenPengajuan->status_terkini !== DocumentStatus::MenungguSK) {
            return back()->with('error', "Keputusan Pimpinan hanya dapat diberikan saat berkas berada di tahap 'Menunggu SK / Penetapan Universitas' (status saat ini: {$dokumenPengajuan->status_terkini->label()}).");
        }

        $validated = $request->validate([
            'keputusan' => ['required', 'string', 'in:Disetujui,Ditolak'],
            'catatan' => ['required', 'string', 'min:5'],
        ], [
            'keputusan.required' => 'Pilih keputusan persetujuan kegiatan.',
            'keputusan.in' => 'Pilihan keputusan harus Disetujui atau Ditolak.',
            'catatan.required' => 'Wajib memberikan catatan atau pertimbangan keputusan pimpinan.',
            'catatan.min' => 'Catatan pimpinan minimal 5 karakter.',
        ]);

        $targetStatus = match ($validated['keputusan']) {
            'Disetujui' => DocumentStatus::Disetujui,
            'Ditolak' => DocumentStatus::Ditolak,
        };

        $posisiBerkas = match ($validated['keputusan']) {
            'Disetujui' => 'Pelaksana Kegiatan / Pengusul',
            'Ditolak' => 'Arsip Fakultas / Pengusul',
        };

        DB::transaction(function () use ($dokumenPengajuan, $user, $validated, $targetStatus, $posisiBerkas) {
            $dokumenPengajuan->update([
                'keputusan_pimpinan' => $validated['keputusan'],
                'catatan_pimpinan' => $validated['catatan'],
                'status_terkini' => $targetStatus,
            ]);

            StatusTracking::create([
                'dokumen_pengajuan_id' => $dokumenPengajuan->id,
                'user_id' => $user->id,
                'tahap' => $targetStatus,
                'posisi_berkas' => $posisiBerkas,
                'catatan' => "[Keputusan Pimpinan - {$validated['keputusan']}]: {$validated['catatan']}",
                'waktu_update' => now(),
            ]);
        });

        return back()->with('success', "Keputusan Pimpinan ({$validated['keputusan']}) berhasil dicatat. Status dokumen diperbarui.");
    }
}
