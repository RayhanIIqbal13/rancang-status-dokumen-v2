<?php

namespace App\Models;

use App\Casts\DocumentStatusCast;
use App\Enums\DocumentStatus;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;

class DokumenPengajuan extends Model
{
    use HasFactory;

    protected $table = 'dokumen_pengajuans';

    public const UNITS = [
        'Jurusan Sains dan Analitika Data',
        'Jurusan Teknik Elektro, Informatika, dan Bisnis',
        'Program Studi Fisika',
        'Program Studi Matematika',
        'Program Studi Statistika',
        'Program Studi Ilmu Aktuaria',
        'Program Studi Teknik Elektro',
        'Program Studi Sistem Informasi',
        'Program Studi Informatika',
        'Program Studi Bisnis Digital',
        'Program Studi Teknik Biomedis',
        'Program Studi Magister Manajemen Teknologi',
        'Laboratorium Fisika Lanjut',
        'Laboratorium Fisika Dasar',
        'Laboratorium Komputasi dan Data',
        'Laboratorium Sistem Cerdas',
        'Laboratorium Inovasi Digital',
        'Gugus Jaminan Mutu (GJM) Fakultas',
        'Kemahasiswaan',
        'FAKULTAS',
    ];

    public const IKU_LIST = [
        'IKU 1: Lulusan Mendapat Pekerjaan yang Layak',
        'IKU 2: Mahasiswa Mendapat Pengalaman di Luar Kampus',
        'IKU 3: Dosen Berkegiatan di Luar Kampus',
        'IKU 4: Praktisi Mengajar di Dalam Kampus / Kualifikasi Dosen',
        'IKU 5: Hasil Riset & Pengabdian Masyarakat Diterapkan',
        'IKU 6: Program Studi Bekerjasama dengan Mitra Kelas Dunia',
        'IKU 7: Kelas Kolaboratif dan Partisipatif',
        'IKU 8: Program Studi Terakreditasi Internasional / Unggul',
    ];

    protected $fillable = [
        'user_id',
        'nomor_pengajuan',
        'nama_kegiatan',
        'unit_pengusul',
        'jenis_anggaran',
        'kode_akun',
        'iku_target',
        'uraian',
        'tgl_pelaksanaan',
        'total_usulan',
        'rab_items',
        'file_proposal',
        'file_pendukung',
        'status_terkini',
        'keputusan_pimpinan',
        'catatan_pimpinan',
    ];

    protected $appends = [
        'id_dokumen',
        'id_user',
        'file_proposal_url',
        'has_file_proposal',
        'file_pendukung_url',
        'has_file_pendukung',
        'can_delete',
        'has_bukti_spj',
        'jumlah_bukti_spj',
        'is_spj_revision',
        'has_been_approved',
    ];

    protected function casts(): array
    {
        return [
            'tgl_pelaksanaan' => 'date',
            'total_usulan' => 'decimal:2',
            'rab_items' => 'array',
            'status_terkini' => DocumentStatusCast::class,
        ];
    }

    public function getIdDokumenAttribute(): ?int
    {
        return $this->id;
    }

    public function getIdUserAttribute(): ?int
    {
        return $this->user_id;
    }

    public function getFileProposalUrlAttribute(): ?string
    {
        if (! $this->file_proposal) {
            return null;
        }

        return route('dokumen-pengajuan.proposal.view', $this->id);
    }

    public function getHasFileProposalAttribute(): bool
    {
        return ! empty($this->file_proposal);
    }

    public function getFilePendukungUrlAttribute(): ?string
    {
        if (! $this->file_pendukung) {
            return null;
        }

        return route('dokumen-pengajuan.pendukung.view', $this->id);
    }

    public function getHasFilePendukungAttribute(): bool
    {
        return ! empty($this->file_pendukung);
    }

    public function getCanDeleteAttribute(): bool
    {
        $user = auth()->user();
        if (! $user) {
            return false;
        }

        if ($user->isAdmin()) {
            return true;
        }

        if ($user->isStafKeuangan() && $this->status_terkini === DocumentStatus::Diajukan) {
            return true;
        }

        return $this->user_id === $user->id && (
            $this->status_terkini === DocumentStatus::Diajukan ||
            ($this->status_terkini === DocumentStatus::PerluRevisi && ! $this->has_been_approved)
        );
    }

    public function getHasBuktiSpjAttribute(): bool
    {
        if ($this->relationLoaded('buktiPengeluarans')) {
            return $this->buktiPengeluarans->isNotEmpty();
        }

        return $this->buktiPengeluarans()->exists();
    }

    public function getJumlahBuktiSpjAttribute(): int
    {
        if ($this->relationLoaded('buktiPengeluarans')) {
            return $this->buktiPengeluarans->count();
        }

        return $this->buktiPengeluarans()->count();
    }

    /**
     * Check if the document has ever passed approval stage.
     */
    public function getHasBeenApprovedAttribute(): bool
    {
        if ($this->keputusan_pimpinan === 'Disetujui') {
            return true;
        }

        if ($this->relationLoaded('statusTrackings')) {
            return $this->statusTrackings->contains(function ($st) {
                $val = $st->tahap instanceof DocumentStatus ? $st->tahap->value : (string) $st->tahap;
                return in_array($val, [
                    DocumentStatus::Disetujui->value,
                    DocumentStatus::SpjDiverifikasi->value,
                    DocumentStatus::DiteruskanPPK->value,
                    DocumentStatus::DiprosesSakti->value,
                    DocumentStatus::DanaCair->value,
                ], true);
            });
        }

        return $this->statusTrackings()->whereIn('tahap', [
            DocumentStatus::Disetujui->value,
            DocumentStatus::SpjDiverifikasi->value,
            DocumentStatus::DiteruskanPPK->value,
            DocumentStatus::DiprosesSakti->value,
            DocumentStatus::DanaCair->value,
        ])->exists();
    }

    /**
     * Determine if current Perlu Revisi state is specifically for SPJ receipt corrections.
     */
    public function getIsSpjRevisionAttribute(): bool
    {
        return $this->status_terkini === DocumentStatus::PerluRevisi && $this->has_been_approved;
    }

    /**
     * The applicant user who created this document.
     *
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class, 'user_id');
    }

    /**
     * Status tracking history records, in chronological order.
     *
     * @return HasMany<StatusTracking, $this>
     */
    public function statusTrackings(): HasMany
    {
        return $this->hasMany(StatusTracking::class, 'dokumen_pengajuan_id')->orderBy('waktu_update', 'desc');
    }

    /**
     * Status tracking history records in ascending order for timeline progression.
     *
     * @return HasMany<StatusTracking, $this>
     */
    public function statusTimeline(): HasMany
    {
        return $this->hasMany(StatusTracking::class, 'dokumen_pengajuan_id')->orderBy('waktu_update', 'asc');
    }

    /**
     * Get the latest status tracking record.
     *
     * @return HasOne<StatusTracking, $this>
     */
    public function latestStatusTracking(): HasOne
    {
        return $this->hasOne(StatusTracking::class, 'dokumen_pengajuan_id')->latestOfMany('waktu_update');
    }

    /**
     * Expense receipts and evidence items.
     *
     * @return HasMany<BuktiPengeluaran, $this>
     */
    public function buktiPengeluarans(): HasMany
    {
        return $this->hasMany(BuktiPengeluaran::class, 'dokumen_pengajuan_id');
    }

    /**
     * Budget disbursement realization (0..1).
     *
     * @return HasOne<RealisasiAnggaran, $this>
     */
    public function realisasiAnggaran(): HasOne
    {
        return $this->hasOne(RealisasiAnggaran::class, 'dokumen_pengajuan_id');
    }

    /**
     * Filter documents accessible by the given user.
     */
    public function scopeAccessibleBy(Builder $query, ?User $user = null): Builder
    {
        if (! $user) {
            return $query;
        }

        if ($user->isPengusul()) {
            return $query->where('user_id', $user->id);
        }

        return $query;
    }

    /**
     * Scope to search documents by keyword.
     */
    public function scopeSearch(Builder $query, ?string $search): Builder
    {
        if (empty($search)) {
            return $query;
        }

        return $query->where(function (Builder $q) use ($search) {
            $q->where('nomor_pengajuan', 'like', "%{$search}%")
                ->orWhere('nama_kegiatan', 'like', "%{$search}%")
                ->orWhere('unit_pengusul', 'like', "%{$search}%")
                ->orWhere('iku_target', 'like', "%{$search}%")
                ->orWhere('jenis_anggaran', 'like', "%{$search}%")
                ->orWhereHas('user', function (Builder $userQuery) use ($search) {
                    $userQuery->where('name', 'like', "%{$search}%")
                        ->orWhere('unit', 'like', "%{$search}%");
                });
        });
    }

    /**
     * Scope to filter by status.
     */
    public function scopeWithStatus(Builder $query, ?string $status): Builder
    {
        if (empty($status) || $status === 'all') {
            return $query;
        }

        return $query->where('status_terkini', $status);
    }

    /**
     * Scope to filter by unit pengusul.
     */
    public function scopeWithUnit(Builder $query, ?string $unit): Builder
    {
        if (empty($unit) || $unit === 'all') {
            return $query;
        }

        return $query->where('unit_pengusul', $unit);
    }

    /**
     * Generate the next guaranteed unique sequential reference number for the given year.
     * Prevents collisions even if previous records have been deleted or gaps exist.
     */
    public static function generateNextNomorPengajuan(?string $year = null): string
    {
        $year = $year ?: now()->format('Y');
        $prefix = "PROP/{$year}/";

        $existingNumbers = static::where('nomor_pengajuan', 'like', "{$prefix}%")
            ->pluck('nomor_pengajuan')
            ->map(function ($val) use ($year) {
                if (preg_match('/^PROP\/'.preg_quote($year, '/').'\/(\d+)$/', $val, $matches)) {
                    $num = (int) $matches[1];

                    // Exclude high-range test fixtures (>= 8000) if regular sequence is lower
                    return $num < 8000 ? $num : 0;
                }

                return 0;
            })
            ->filter()
            ->values()
            ->toArray();

        $max = ! empty($existingNumbers) ? max($existingNumbers) : 0;
        $next = $max + 1;

        do {
            $candidate = sprintf('PROP/%s/%04d', $year, $next);
            $exists = static::where('nomor_pengajuan', $candidate)->exists();
            if ($exists) {
                $next++;
            }
        } while ($exists);

        return $candidate;
    }
}
