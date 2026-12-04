<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

class RealisasiAnggaran extends Model
{
    use HasFactory;

    protected $table = 'realisasi_anggarans';

    protected $fillable = [
        'dokumen_pengajuan_id',
        'total_realisasi',
        'tgl_pencairan',
        'status_pencairan',
        'draf_rekap_spj',
    ];

    protected $appends = [
        'id_realisasi',
        'id_dokumen',
        'nomor_sp2d',
        'kategori_akun',
        'catatan',
    ];

    protected function casts(): array
    {
        return [
            'total_realisasi' => 'decimal:2',
            'tgl_pencairan' => 'date',
        ];
    }

    public function getIdRealisasiAttribute(): int
    {
        return $this->id;
    }

    public function getIdDokumenAttribute(): int
    {
        return $this->dokumen_pengajuan_id;
    }

    /**
     * Decode JSON payload stored in draf_rekap_spj safely.
     *
     * @return array<string, mixed>|null
     */
    public static function decodePayload(?string $value): ?array
    {
        if (! is_string($value)) {
            return null;
        }
        $trimmed = trim($value);
        if (str_starts_with($trimmed, '{') && str_ends_with($trimmed, '}')) {
            $decoded = json_decode($trimmed, true);
            if (json_last_error() === JSON_ERROR_NONE && is_array($decoded)) {
                return $decoded;
            }
        }

        return null;
    }

    /**
     * Extract plain human-readable catatan from raw draf_rekap_spj or JSON payload.
     */
    public static function extractPlainCatatan(?string $value): ?string
    {
        $current = $value;
        // Unwrap nested JSON payloads if a previous form edit saved raw JSON inside catatan.
        for ($i = 0; $i < 3; $i++) {
            if (! is_string($current)) {
                return null;
            }
            $trimmed = trim($current);
            if ($trimmed === '') {
                return null;
            }
            $decoded = self::decodePayload($trimmed);
            if ($decoded !== null) {
                if (! array_key_exists('catatan', $decoded) || $decoded['catatan'] === null) {
                    return null;
                }
                $current = (string) $decoded['catatan'];
                continue;
            }

            return $trimmed;
        }

        return null;
    }

    public function getNomorSp2dAttribute(): ?string
    {
        if (! $this->draf_rekap_spj) {
            return null;
        }
        $data = self::decodePayload($this->draf_rekap_spj);
        if ($data !== null && ! empty($data['nomor_sp2d'])) {
            return (string) $data['nomor_sp2d'];
        }
        if (preg_match('/\[(?:No\.?\s*SP2D|Nomor\s*SAKTI):\s*([^\]]+)\]/i', trim($this->draf_rekap_spj), $matches)) {
            return trim($matches[1]);
        }

        return null;
    }

    public function getKategoriAkunAttribute(): ?string
    {
        if (! $this->draf_rekap_spj) {
            return '521211 - Belanja Bahan / Operasional';
        }
        $data = self::decodePayload($this->draf_rekap_spj);
        if ($data !== null && ! empty($data['kategori_akun'])) {
            return (string) $data['kategori_akun'];
        }
        if (preg_match('/\[Akun:\s*([^\]]+)\]/i', trim($this->draf_rekap_spj), $matches)) {
            return trim($matches[1]);
        }

        return '521211 - Belanja Bahan / Operasional';
    }

    public function getCatatanAttribute(): ?string
    {
        return self::extractPlainCatatan($this->draf_rekap_spj);
    }

    /**
     * @return BelongsTo<DokumenPengajuan, $this>
     */
    public function dokumenPengajuan(): BelongsTo
    {
        return $this->belongsTo(DokumenPengajuan::class, 'dokumen_pengajuan_id');
    }
}
