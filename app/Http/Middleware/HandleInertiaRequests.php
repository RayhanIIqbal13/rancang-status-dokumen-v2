<?php

namespace App\Http\Middleware;

use App\Enums\DocumentStatus;
use App\Models\DokumenPengajuan;
use Illuminate\Foundation\Inspiring;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        [$message, $author] = str(Inspiring::quotes()->random())->explode('-');

        return array_merge(parent::share($request), [
            ...parent::share($request),
            'name' => config('app.name'),
            'quote' => ['message' => trim($message), 'author' => trim($author)],
            'auth' => [
                'user' => $request->user(),
            ],
            'notifications' => function () use ($request) {
                $user = $request->user();
                if (! $user) {
                    return [];
                }

                $query = DokumenPengajuan::query()
                    ->with(['user:id,name,unit']);

                if ($user->isPengusul()) {
                    // Pengusul menerima notifikasi tindakan: Disetujui (unggah SPJ), Perlu Revisi, atau Ditolak
                    $query->where('user_id', $user->id)
                        ->whereIn('status_terkini', [
                            DocumentStatus::Disetujui->value,
                            DocumentStatus::PerluRevisi->value,
                            DocumentStatus::Ditolak->value,
                        ]);
                } elseif ($user->isPimpinan()) {
                    // Pimpinan hanya menerima notifikasi dokumen yang telah mencapai tahap Menunggu SK / Penetapan Universitas
                    $query->where('status_terkini', DocumentStatus::MenungguSK->value);
                } else {
                    $query->whereIn('status_terkini', [
                        DocumentStatus::Diajukan->value,
                        DocumentStatus::VerifikasiFakultas->value,
                        DocumentStatus::Disetujui->value,
                        DocumentStatus::SpjDiverifikasi->value,
                    ]);
                }

                return $query->orderByRaw("CASE WHEN status_terkini = '" . DocumentStatus::SpjDiverifikasi->value . "' THEN 1 WHEN status_terkini = '" . DocumentStatus::Diajukan->value . "' THEN 2 ELSE 3 END")
                    ->latest('updated_at')
                    ->limit(20)
                    ->get()
                    ->map(function ($doc) use ($user) {
                        $isApproved = $doc->status_terkini === DocumentStatus::Disetujui;
                        $isRevision = $doc->status_terkini === DocumentStatus::PerluRevisi;
                        $isRejected = $doc->status_terkini === DocumentStatus::Ditolak;
                        $isNew = $doc->status_terkini === DocumentStatus::Diajukan;
                        $isMenungguSK = $doc->status_terkini === DocumentStatus::MenungguSK;
                        $isSpj = $doc->status_terkini === DocumentStatus::SpjDiverifikasi;

                        if ($user->isPimpinan()) {
                            $type = 'needs_approval';
                            $title = 'Menunggu SK & Persetujuan Pimpinan';
                            $url = route('dokumen-pengajuan.show', $doc->id);
                        } elseif ($user->isStafKeuangan() || $user->isAdmin()) {
                            if ($isSpj) {
                                $type = 'spj_diverifikasi';
                                $title = 'SPJ Diterima — Verifikasi SPJ (Perlu Revisi / Teruskan ke PPK)';
                                $url = route('dokumen-pengajuan.show', ['dokumenPengajuan' => $doc->id, 'tab' => 'spj']);
                            } elseif ($isApproved) {
                                $type = 'proposal_disetujui';
                                $title = 'Usulan Telah Disetujui Pimpinan (SK Terbit)';
                                $url = route('dokumen-pengajuan.show', $doc->id);
                            } elseif ($isNew) {
                                $type = 'new_proposal';
                                $title = 'Proposal Baru Diajukan — Perlu Verifikasi';
                                $url = route('dokumen-pengajuan.show', $doc->id);
                            } else {
                                $type = 'verifikasi_fakultas';
                                $title = 'Dokumen Masuk Verifikasi Fakultas';
                                $url = route('dokumen-pengajuan.show', $doc->id);
                            }
                        } else {
                            $isSpjRevision = $isRevision && $doc->is_spj_revision;

                            $type = $isApproved
                                ? 'approved_upload_spj'
                                : ($isNew ? 'new_proposal' : ($isSpjRevision ? 'spj_revision' : ($isRevision ? 'revision' : ($isRejected ? 'rejected' : 'status_action'))));

                            $title = $isApproved
                                ? 'Usulan Disetujui — Silakan Unggah SPJ'
                                : ($isSpjRevision
                                    ? 'Kuitansi SPJ Perlu Revisi — Harap Lengkapi Bukti Pengeluaran'
                                    : ($isRevision
                                        ? 'Usulan Perlu Revisi'
                                        : ($isRejected ? 'Usulan Ditolak oleh Pimpinan' : 'Pembaruan Dokumen Pengajuan')));

                            $url = ($isApproved || $isSpjRevision)
                                ? route('dokumen-pengajuan.show', ['dokumenPengajuan' => $doc->id, 'tab' => 'spj', 'action' => 'upload_spj'])
                                : route('status-tracking.show', $doc->id);
                        }

                        return [
                            'id' => $doc->id,
                            'type' => $type,
                            'title' => $title,
                            'nomor_pengajuan' => $doc->nomor_pengajuan,
                            'nama_kegiatan' => $doc->nama_kegiatan,
                            'jenis_anggaran' => $doc->jenis_anggaran,
                            'total_usulan' => (float) $doc->total_usulan,
                            'status_terkini' => $doc->status_terkini->value ?? (string) $doc->status_terkini,
                            'user_name' => $doc->user->name ?? 'Pengusul',
                            'user_unit' => $doc->user->unit ?? 'Fakultas',
                            'time_ago' => $doc->updated_at ? $doc->updated_at->diffForHumans() : ($doc->created_at ? $doc->created_at->diffForHumans() : 'Baru saja'),
                            'created_at' => $doc->created_at ? $doc->created_at->toISOString() : null,
                            'url' => $url,
                        ];
                    });
            },
            'flash' => [
                'success' => $request->session()->get('success'),
                'error' => $request->session()->get('error'),
            ],
        ]);
    }
}
