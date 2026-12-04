<?php

namespace App\Http\Controllers;

use App\Enums\DocumentStatus;
use App\Models\DokumenPengajuan;
use App\Models\PaguUnit;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

class PaguUnitController extends Controller
{
    /**
     * Official Plafon Pagu Anggaran per Program Studi / Unit FSTI ITK TA 2026.
     * Sesuai struktur unit resmi fakultas FSTI ITK (20 Unit).
     *
     * @var array<string, float>
     */
    public const PAGU_ALOKASI = [
        'Jurusan Sains dan Analitika Data' => 45000000,
        'Jurusan Teknik Elektro, Informatika, dan Bisnis' => 45000000,
        'Program Studi Fisika' => 50000000,
        'Program Studi Matematika' => 55000000,
        'Program Studi Statistika' => 55000000,
        'Program Studi Ilmu Aktuaria' => 50000000,
        'Program Studi Teknik Elektro' => 75000000,
        'Program Studi Sistem Informasi' => 85000000,
        'Program Studi Informatika' => 95000000,
        'Program Studi Bisnis Digital' => 65000000,
        'Program Studi Teknik Biomedis' => 60000000,
        'Program Studi Magister Manajemen Teknologi' => 50000000,
        'Laboratorium Fisika Lanjut' => 30000000,
        'Laboratorium Fisika Dasar' => 30000000,
        'Laboratorium Komputasi dan Data' => 35000000,
        'Laboratorium Sistem Cerdas' => 35000000,
        'Laboratorium Inovasi Digital' => 35000000,
        'Gugus Jaminan Mutu (GJM) Fakultas' => 30000000,
        'Kemahasiswaan' => 70000000,
        'FAKULTAS' => 120000000,
    ];

    /**
     * Normalize unit names for backwards compatibility with older seeders/documents.
     */
    public static function normalizeUnitName(?string $unit): string
    {
        if (!$unit) {
            return 'FAKULTAS';
        }
        $trimmed = trim($unit);
        if ($trimmed === 'Kemahasiswaan (FSTI ITK)' || str_contains($trimmed, 'Kemahasiswaan')) {
            return 'Kemahasiswaan';
        }
        if ($trimmed === 'Fakultas Sains dan Teknologi Informasi (Dekanat)' || str_contains($trimmed, 'Dekanat') || str_contains($trimmed, 'Fakultas Sains dan Teknologi') || $trimmed === 'Dekanat FSTI ITK') {
            return 'FAKULTAS';
        }
        return $trimmed;
    }

    /**
     * Display transparency dashboard for Unit Pagu allocation, absorption %, and monthly trends.
     */
    public function index(Request $request): Response
    {
        $user = $request->user();
        $selectedYear = (int) $request->query('year', 2026);
        $selectedUnit = $request->query('unit', 'all');

        // Fetch documents accessible by the user for the target year
        $query = DokumenPengajuan::query()
            ->accessibleBy($user)
            ->whereYear('tgl_pelaksanaan', $selectedYear);

        $documents = $query->get();

        $monthNames = [
            1 => 'Januari',
            2 => 'Februari',
            3 => 'Maret',
            4 => 'April',
            5 => 'Mei',
            6 => 'Juni',
            7 => 'Juli',
            8 => 'Agustus',
            9 => 'September',
            10 => 'Oktober',
            11 => 'November',
            12 => 'Desember',
        ];

        // Gather all unit allocations, combining official defaults with database persisted ceilings
        $storedPagus = PaguUnit::where('tahun', $selectedYear)->get()->keyBy('unit');
        $allAlokasi = self::PAGU_ALOKASI;

        // Apply customized ceilings stored in database
        foreach ($storedPagus as $uName => $stored) {
            $allAlokasi[$uName] = (float) $stored->nominal_pagu;
        }

        foreach ($documents as $doc) {
            $norm = self::normalizeUnitName($doc->unit_pengusul ?? $doc->user?->unit);
            if ($norm && !isset($allAlokasi[$norm])) {
                $allAlokasi[$norm] = (float) ($storedPagus[$norm]->nominal_pagu ?? 50000000);
            }
        }

        $unitReports = [];
        $totalPaguFakultas = 0;
        $totalUsulanFakultas = 0;
        $totalDisetujuiFakultas = 0;
        $totalCairFakultas = 0;

        foreach ($allAlokasi as $unitName => $plafonPagu) {
            $totalPaguFakultas += $plafonPagu;

            // Filter docs for this unit (with normalized name matching)
            $unitDocs = $documents->filter(function ($doc) use ($unitName) {
                $rawUnit = $doc->unit_pengusul ?? $doc->user?->unit ?? '';
                if ($rawUnit === $unitName) {
                    return true;
                }
                return self::normalizeUnitName($rawUnit) === $unitName;
            });

            $totalUsulanNominal = (float) $unitDocs->sum('total_usulan');
            $totalUsulanCount = $unitDocs->count();

            // Approved documents (stage 5..9)
            $approvedDocs = $unitDocs->filter(function ($doc) {
                return in_array($doc->status_terkini, [
                    DocumentStatus::Disetujui,
                    DocumentStatus::SpjDiverifikasi,
                    DocumentStatus::DiteruskanPPK,
                    DocumentStatus::DiprosesSakti,
                    DocumentStatus::DanaCair,
                ]);
            });

            $totalDisetujuiNominal = (float) $approvedDocs->sum('total_usulan');
            $totalDisetujuiCount = $approvedDocs->count();

            // Disbursed documents (stage 8)
            $cairDocs = $unitDocs->filter(fn ($d) => $d->status_terkini === DocumentStatus::DanaCair);
            $totalCairNominal = (float) $cairDocs->sum('total_usulan');

            $totalUsulanFakultas += $totalUsulanNominal;
            $totalDisetujuiFakultas += $totalDisetujuiNominal;
            $totalCairFakultas += $totalCairNominal;

            $sisaPagu = max(0, $plafonPagu - $totalDisetujuiNominal);
            $serapanPersen = $plafonPagu > 0 ? round(($totalDisetujuiNominal / $plafonPagu) * 100, 1) : 0;

            // Monthly breakdown 1..12
            $bulanan = [];
            for ($m = 1; $m <= 12; $m++) {
                $monthDocs = $approvedDocs->filter(function ($doc) use ($m) {
                    return (int) date('n', strtotime($doc->tgl_pelaksanaan)) === $m;
                });

                $nominalBulan = (float) $monthDocs->sum('total_usulan');
                $bulanan[] = [
                    'bulan' => $m,
                    'nama_bulan' => $monthNames[$m],
                    'nominal' => $nominalBulan,
                    'count' => $monthDocs->count(),
                    'is_reimbursement_period' => $m === 2, // Februari
                    'is_talangan_period' => $m === 1, // Januari (talangan)
                ];
            }

            // Determine status
            $statusSerapan = 'Aman';
            $badgeColor = 'emerald';
            if ($serapanPersen > 100) {
                $statusSerapan = 'Melebihi Plafon';
                $badgeColor = 'rose';
            } elseif ($serapanPersen >= 85) {
                $statusSerapan = 'Mendekati Plafon';
                $badgeColor = 'rose';
            } elseif ($serapanPersen >= 70) {
                $statusSerapan = 'Waspada';
                $badgeColor = 'amber';
            }

            $unitReports[] = [
                'unit' => $unitName,
                'plafon_pagu' => $plafonPagu,
                'total_usulan_nominal' => $totalUsulanNominal,
                'total_usulan_count' => $totalUsulanCount,
                'total_disetujui_nominal' => $totalDisetujuiNominal,
                'total_disetujui_count' => $totalDisetujuiCount,
                'total_cair_nominal' => $totalCairNominal,
                'sisa_pagu' => $sisaPagu,
                'serapan_persen' => $serapanPersen,
                'status_serapan' => $statusSerapan,
                'badge_color' => $badgeColor,
                'keterangan' => $storedPagus[$unitName]->keterangan ?? null,
                'bulanan' => $bulanan,
            ];
        }

        // Monthly faculty aggregate
        $monthlyAggregates = [];
        for ($m = 1; $m <= 12; $m++) {
            $monthTotal = 0;
            $monthCount = 0;
            foreach ($unitReports as $report) {
                $monthTotal += $report['bulanan'][$m - 1]['nominal'];
                $monthCount += $report['bulanan'][$m - 1]['count'];
            }
            $monthlyAggregates[] = [
                'bulan' => $m,
                'nama_bulan' => $monthNames[$m],
                'nominal' => $monthTotal,
                'count' => $monthCount,
                'keterangan' => $m === 1
                    ? 'Dana Talangan Unit (Belum Ada Kas)'
                    : ($m === 2 ? 'Realisasi Pencairan Reimbursement' : 'Operasional Normal'),
            ];
        }

        // Filter unit if requested or if user is Pengusul (isolasi data antarprodi sesuai notulensi)
        $filteredReports = $unitReports;
        $selectableUnits = array_keys($allAlokasi);

        if ($user->isPengusul()) {
            $userUnitNorm = self::normalizeUnitName($user->unit);
            $matched = array_values(array_filter($unitReports, function ($r) use ($user, $userUnitNorm) {
                return $r['unit'] === $user->unit || $r['unit'] === $userUnitNorm;
            }));
            if (!empty($matched)) {
                $filteredReports = $matched;
                $selectableUnits = [$matched[0]['unit']];
            }
        } elseif ($selectedUnit !== 'all') {
            $filteredReports = array_values(array_filter($unitReports, fn ($r) => $r['unit'] === $selectedUnit));
        }

        $overallSummary = [
            'total_pagu_fakultas' => $totalPaguFakultas,
            'total_usulan_fakultas' => $totalUsulanFakultas,
            'total_disetujui_fakultas' => $totalDisetujuiFakultas,
            'total_cair_fakultas' => $totalCairFakultas,
            'sisa_pagu_fakultas' => max(0, $totalPaguFakultas - $totalDisetujuiFakultas),
            'rata_rata_serapan_persen' => $totalPaguFakultas > 0 ? round(($totalDisetujuiFakultas / $totalPaguFakultas) * 100, 1) : 0,
        ];

        $existingYears = DokumenPengajuan::query()
            ->whereNotNull('tgl_pelaksanaan')
            ->pluck('tgl_pelaksanaan')
            ->map(fn ($d) => (int) date('Y', strtotime($d)))
            ->unique()
            ->values()
            ->toArray();
        $availableYears = array_values(array_unique(array_merge([2026, 2025, 2024], $existingYears)));
        rsort($availableYears);

        return Inertia::render('pagu-unit/index', [
            'unitReports' => $filteredReports,
            'allUnits' => $selectableUnits,
            'monthlyAggregates' => $monthlyAggregates,
            'overallSummary' => $overallSummary,
            'availableYears' => $availableYears,
            'filters' => [
                'year' => $selectedYear,
                'unit' => $selectedUnit,
            ],
            'reimbursementNotice' => [
                'title' => 'Skema Pembiayaan & Reimbursement Kas Awal Tahun (FSTI ITK)',
                'message' => 'Alokasi DIPA / Rekening Kas Utama Fakultas belum aktif pada bulan Januari. Seluruh kegiatan akademik dan operasional unit di awal tahun berjalan dengan skema dana talangan unit, dan direalisasikan / di-reimburse penuh pada pencairan bulan Februari setelah akun pagu resmi aktif.',
            ],
            'canManagePagu' => $user->isStafKeuangan() || $user->isAdmin(),
        ]);
    }

    /**
     * Store or update a unit's budget ceiling (Plafon Pagu).
     */
    public function store(Request $request): RedirectResponse
    {
        $user = $request->user();
        if (! ($user->isStafKeuangan() || $user->isAdmin())) {
            abort(403, 'Hanya Staf Keuangan atau Administrator yang berhak mengatur batas pagu anggaran.');
        }

        $validated = $request->validate([
            'unit' => ['required', 'string', 'max:255'],
            'tahun' => ['required', 'integer', 'min:2020', 'max:2040'],
            'nominal_pagu' => ['required', 'numeric', 'min:0', 'max:999999999999'],
            'keterangan' => ['nullable', 'string', 'max:255'],
        ], [
            'unit.required' => 'Unit / Program Studi wajib dipilih.',
            'nominal_pagu.required' => 'Nominal plafon pagu wajib diisi.',
            'nominal_pagu.numeric' => 'Nominal pagu harus berupa angka.',
            'nominal_pagu.min' => 'Nominal pagu minimal Rp 0.',
        ]);

        PaguUnit::updateOrCreate(
            [
                'unit' => $validated['unit'],
                'tahun' => $validated['tahun'],
            ],
            [
                'nominal_pagu' => $validated['nominal_pagu'],
                'keterangan' => $validated['keterangan'] ?? null,
                'updated_by' => $user->id,
            ]
        );

        $formatted = number_format((float) $validated['nominal_pagu'], 0, ',', '.');
        return back()->with('success', "Plafon pagu untuk {$validated['unit']} TA {$validated['tahun']} berhasil diatur menjadi Rp {$formatted}.");
    }
}
