<?php

namespace App\Http\Controllers;

use App\Enums\DocumentStatus;
use App\Http\Requests\StoreBuktiPengeluaranRequest;
use App\Models\BuktiPengeluaran;
use App\Models\DokumenPengajuan;
use App\Models\StandarBiaya;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Inertia\Inertia;
use Inertia\Response;

class BuktiPengeluaranController extends Controller
{
    /**
     * Display a listing of expenditure receipts across applications.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();

        $query = BuktiPengeluaran::query()
            ->with([
                'standarBiaya',
                'dokumenPengajuan' => function ($q) {
                    $q->select('id', 'user_id', 'nomor_pengajuan', 'nama_kegiatan', 'status_terkini')
                        ->with('user:id,name,unit');
                },
            ])
            ->whereHas('dokumenPengajuan', function ($q) use ($user) {
                $q->accessibleBy($user);
            })
            ->latest();

        if ($request->filled('status_validasi') && $request->query('status_validasi') !== 'all') {
            $valStatus = $request->query('status_validasi');
            if ($valStatus === 'Perlu Verifikasi') {
                $query->whereIn('status_validasi_sbm', ['Perlu Verifikasi', 'Melebihi SBM', 'Belum Divalidasi']);
            } else {
                $query->where('status_validasi_sbm', $valStatus);
            }
        }

        if ($request->filled('search')) {
            $search = $request->query('search');
            $query->where(function ($q) use ($search) {
                $q->where('jenis_bukti', 'like', "%{$search}%")
                    ->orWhereHas('dokumenPengajuan', function ($docQ) use ($search) {
                        $docQ->where('nomor_pengajuan', 'like', "%{$search}%")
                            ->orWhere('nama_kegiatan', 'like', "%{$search}%");
                    });
            });
        }

        $buktiList = $query->paginate(15)->withQueryString();

        $stats = [
            'total_bukti' => BuktiPengeluaran::whereHas('dokumenPengajuan', fn ($q) => $q->accessibleBy($user))->count(),
            'total_nominal' => (float) BuktiPengeluaran::whereHas('dokumenPengajuan', fn ($q) => $q->accessibleBy($user))->sum('nominal'),
            'sesuai_sbm' => BuktiPengeluaran::whereHas('dokumenPengajuan', fn ($q) => $q->accessibleBy($user))->where('status_validasi_sbm', 'Sesuai SBM')->count(),
            'perlu_verifikasi' => BuktiPengeluaran::whereHas('dokumenPengajuan', fn ($q) => $q->accessibleBy($user))->whereIn('status_validasi_sbm', ['Perlu Verifikasi', 'Melebihi SBM', 'Belum Divalidasi'])->count(),
        ];

        return Inertia::render('bukti-pengeluaran/index', [
            'buktiList' => $buktiList,
            'filters' => [
                'search' => $request->query('search', ''),
                'status_validasi' => $request->query('status_validasi', 'all'),
            ],
            'stats' => $stats,
        ]);
    }

    /**
     * Store a new proof of expenditure / SPJ receipt item.
     */
    public function store(DokumenPengajuan $dokumenPengajuan, StoreBuktiPengeluaranRequest $request): RedirectResponse
    {
        $this->authorize('view', $dokumenPengajuan);

        $user = $request->user();
        if ($user->isStafKeuangan() || $user->isPimpinan()) {
            abort(403, 'Hanya mahasiswa pengaju / pengusul yang berwenang menambahkan bukti pengeluaran SPJ. Staf keuangan dan pimpinan bertugas memverifikasi berkas.');
        }

        // SPJ lock: applicant can upload/complete SPJ during approved/verification/SPJ-revision stages,
        // and is locked before approval or once forwarded to PPK / SAKTI / Dana Cair / Ditolak.
        $canUploadInStage = in_array($dokumenPengajuan->status_terkini, [
            DocumentStatus::Disetujui,
            DocumentStatus::SpjDiverifikasi,
        ], true) || $dokumenPengajuan->is_spj_revision;

        if (! $user->isAdmin() && ! $canUploadInStage) {
            $msg = $dokumenPengajuan->has_been_approved
                ? 'Bukti pengeluaran SPJ sudah terkunci karena berkas telah diteruskan ke PPK, diproses di SAKTI, atau dana telah cair.'
                : 'Bukti pengeluaran SPJ dikunci dan tidak dapat diakses atau diunggah sebelum usulan kegiatan disetujui oleh Pimpinan.';
            abort(403, $msg);
        }

        $validated = $request->validated();

        $filePath = null;
        if ($request->hasFile('file_digital')) {
            $filePath = $request->file('file_digital')->store('bukti_pengeluaran', 'public');
        }

        // Automatic SBM compliance validation check if SBM standard is linked
        $validasiSbm = $validated['status_validasi_sbm'] ?? 'Belum Divalidasi';
        if (! empty($validated['standar_biaya_id'])) {
            $sbm = StandarBiaya::find($validated['standar_biaya_id']);
            if ($sbm) {
                if ((float) $validated['nominal'] <= (float) $sbm->batas_tarif) {
                    $validasiSbm = 'Sesuai SBM';
                } else {
                    $validasiSbm = 'Melebihi SBM';
                }
            }
        }

        BuktiPengeluaran::create([
            'dokumen_pengajuan_id' => $dokumenPengajuan->id,
            'standar_biaya_id' => $validated['standar_biaya_id'] ?? null,
            'jenis_bukti' => $validated['jenis_bukti'],
            'nominal' => $validated['nominal'],
            'file_digital' => $filePath,
            'status_fisik' => $validated['status_fisik'] ?? 'Lengkap & Asli',
            'status_validasi_sbm' => $validasiSbm,
        ]);

        return back()->with('success', 'Bukti pengeluaran SPJ berhasil ditambahkan.');
    }

    /**
     * View/stream an uploaded SPJ proof file inline in browser (works on local & Vercel serverless).
     */
    public function viewFile(DokumenPengajuan $dokumenPengajuan, BuktiPengeluaran $buktiPengeluaran)
    {
        $this->authorize('view', $dokumenPengajuan);

        if ($buktiPengeluaran->dokumen_pengajuan_id !== $dokumenPengajuan->id) {
            abort(404, 'Bukti pengeluaran tidak ditemukan pada dokumen ini.');
        }

        if (! $buktiPengeluaran->file_digital || ! Storage::disk('public')->exists($buktiPengeluaran->file_digital)) {
            abort(404, 'Berkas digital bukti SPJ tidak ditemukan di penyimpanan.');
        }

        $fullPath = Storage::disk('public')->path($buktiPengeluaran->file_digital);
        $mime = Storage::disk('public')->mimeType($buktiPengeluaran->file_digital) ?? 'application/pdf';
        $ext = pathinfo($fullPath, PATHINFO_EXTENSION) ?: 'pdf';
        $safeFileName = preg_replace('/[^a-zA-Z0-9_\.-]/', '_', $dokumenPengajuan->nomor_pengajuan).'_SPJ_'.$buktiPengeluaran->id.'.'.$ext;

        return response()->file($fullPath, [
            'Content-Type' => $mime,
            'Content-Disposition' => 'inline; filename="'.$safeFileName.'"',
        ]);
    }

    /**
     * Remove the specified expense item.
     */
    public function destroy(DokumenPengajuan $dokumenPengajuan, BuktiPengeluaran $buktiPengeluaran): RedirectResponse
    {
        $this->authorize('view', $dokumenPengajuan);

        $user = auth()->user();
        if ($user && ($user->isStafKeuangan() || $user->isPimpinan())) {
            abort(403, 'Staf keuangan dan pimpinan tidak berwenang menghapus bukti pengeluaran SPJ pengusul.');
        }

        $canModifySpj = in_array($dokumenPengajuan->status_terkini, [
            DocumentStatus::Disetujui,
            DocumentStatus::SpjDiverifikasi,
        ], true) || $dokumenPengajuan->is_spj_revision;

        if ($user && ! $user->isAdmin() && ! $canModifySpj) {
            abort(403, 'Bukti pengeluaran SPJ sudah terkunci dan tidak dapat dihapus setelah berkas diteruskan ke PPK/SAKTI atau dana telah cair.');
        }

        if ($buktiPengeluaran->file_digital) {
            Storage::disk('public')->delete($buktiPengeluaran->file_digital);
        }

        $buktiPengeluaran->delete();

        return back()->with('success', 'Bukti pengeluaran berhasil dihapus.');
    }
}
