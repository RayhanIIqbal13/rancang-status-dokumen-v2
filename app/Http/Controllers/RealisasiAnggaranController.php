<?php

namespace App\Http\Controllers;

use App\Enums\DocumentStatus;
use App\Http\Requests\StoreRealisasiAnggaranRequest;
use App\Models\DokumenPengajuan;
use App\Models\RealisasiAnggaran;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class RealisasiAnggaranController extends Controller
{
    /**
     * Display a listing of budget disbursement realizations.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();

        $query = DokumenPengajuan::query()
            ->accessibleBy($user)
            ->with([
                'user:id,name,unit',
                'realisasiAnggaran',
            ])
            ->whereNotNull('status_terkini')
            ->latest();

        if ($request->filled('search')) {
            $query->search($request->query('search'));
        }

        $documents = $query->paginate(12)->withQueryString();

        $totalUsulan = (float) DokumenPengajuan::accessibleBy($user)->sum('total_usulan');
        $totalRealisasi = (float) RealisasiAnggaran::whereHas('dokumenPengajuan', function ($q) use ($user) {
            $q->accessibleBy($user);
        })->sum('total_realisasi');

        $stats = [
            'total_usulan' => $totalUsulan,
            'total_realisasi' => $totalRealisasi,
            'sisa_anggaran' => max(0, $totalUsulan - $totalRealisasi),
            'serapan_persen' => $totalUsulan > 0 ? round(($totalRealisasi / $totalUsulan) * 100, 1) : 0,
        ];

        return Inertia::render('realisasi/index', [
            'documents' => $documents,
            'filters' => [
                'search' => $request->query('search', ''),
            ],
            'stats' => $stats,
        ]);
    }

    /**
     * Store or update budget disbursement realization for a document.
     */
    public function store(DokumenPengajuan $dokumenPengajuan, StoreRealisasiAnggaranRequest $request): RedirectResponse
    {
        $this->authorize('view', $dokumenPengajuan);

        $user = $request->user();
        if (! $user->isStafKeuangan() && ! $user->isAdmin()) {
            abort(403, 'Hanya staf keuangan yang berwenang mencatat realisasi anggaran dan modul SAKTI. Role pimpinan hanya memiliki hak akses pemantauan (monitoring).');
        }

        if ($dokumenPengajuan->status_terkini === DocumentStatus::Ditolak) {
            return back()->with('error', 'Tidak dapat mencatat realisasi anggaran pada dokumen yang telah ditolak.');
        }

        if (! $user->isAdmin() && ! in_array($dokumenPengajuan->status_terkini, [DocumentStatus::DiprosesSakti, DocumentStatus::DanaCair], true)) {
            return back()->with('error', "Pencatatan Realisasi SAKTI & SP2D hanya dapat dilakukan saat dokumen sudah mencapai tahap 'Diproses di SAKTI' atau 'Dana Cair' (status saat ini: {$dokumenPengajuan->status_terkini->label()}).");
        }

        $validated = $request->validated();
        $existing = RealisasiAnggaran::where('dokumen_pengajuan_id', $dokumenPengajuan->id)->first();

        $rawNote = $validated['catatan'] ?? $validated['draf_rekap_spj'] ?? null;
        $plainCatatan = RealisasiAnggaran::extractPlainCatatan($rawNote);

        $nomorSp2d = array_key_exists('nomor_sp2d', $validated)
            ? ($validated['nomor_sp2d'] ?: null)
            : $existing?->nomor_sp2d;
        $kategoriAkun = array_key_exists('kategori_akun', $validated)
            ? ($validated['kategori_akun'] ?: '521211 - Belanja Bahan / Operasional')
            : ($existing && $existing->nomor_sp2d ? $existing->kategori_akun : null);

        $drafRekap = $plainCatatan;
        if ($nomorSp2d !== null || $kategoriAkun !== null) {
            $payload = [
                'nomor_sp2d' => $nomorSp2d,
                'kategori_akun' => $kategoriAkun ?? '521211 - Belanja Bahan / Operasional',
                'catatan' => $plainCatatan,
            ];
            $drafRekap = json_encode($payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        }

        RealisasiAnggaran::updateOrCreate(
            ['dokumen_pengajuan_id' => $dokumenPengajuan->id],
            [
                'total_realisasi' => $validated['total_realisasi'],
                'tgl_pencairan' => $validated['tgl_pencairan'] ?? null,
                'status_pencairan' => $validated['status_pencairan'],
                'draf_rekap_spj' => $drafRekap,
            ]
        );

        return back()->with('success', 'Data realisasi anggaran / pencairan SAKTI berhasil disimpan.');
    }
}
